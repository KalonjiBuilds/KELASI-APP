import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const statuses = ["PRESENT", "ABSENT", "LATE", "EXCUSED"] as const;
const timeSchema = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/).nullable().optional();
const entrySchema = z.object({
  studentId: z.string().min(1),
  status: z.enum(statuses),
  arrivedAt: timeSchema,
  leftAt: timeSchema,
  justification: z.string().trim().max(500).nullable().optional(),
}).strict();
const saveSchema = z.object({
  classId: z.string().min(1),
  date: z.iso.date(),
  entries: z.array(entrySchema).min(1).max(500),
}).strict();

function dateOnly(value: string) {
  return new Date(`${value}T00:00:00.000Z`);
}

function timeOnDate(date: string, time: string | null | undefined) {
  return time ? new Date(`${date}T${time}:00.000Z`) : null;
}

function timeLabel(value: Date | null) {
  return value ? value.toISOString().slice(11, 16) : null;
}

export async function GET(request: Request) {
  const session = await requireRole(["SCHOOL_ADMIN", "DIRECTION", "SUPERVISOR"]);
  if (!session?.schoolId) return NextResponse.json({ error: "Accès réservé au personnel de l’école." }, { status: 403 });
  const url = new URL(request.url);
  const classId = url.searchParams.get("classId");
  const date = url.searchParams.get("date") ?? new Date().toISOString().slice(0, 10);
  if (!classId || !z.iso.date().safeParse(date).success) {
    return NextResponse.json({ error: "Choisissez une classe et une date valide." }, { status: 400 });
  }

  const data = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.school_id', ${session.schoolId!}, true)`;
    const year = await tx.schoolYear.findFirst({
      where: { schoolId: session.schoolId!, active: true },
      select: { id: true, name: true, startDate: true, endDate: true },
    });
    if (!year) return { error: "Aucune année scolaire active n’est configurée." as const };
    const firstDay = year.startDate.toISOString().slice(0, 10);
    const lastDay = year.endDate.toISOString().slice(0, 10);
    if (date < firstDay || date > lastDay) return { error: "La date choisie est en dehors de l’année scolaire active." as const };
    const schoolClass = await tx.schoolClass.findFirst({
      where: { id: classId, schoolId: session.schoolId!, schoolYearId: year.id },
      select: { id: true, name: true },
    });
    if (!schoolClass) return { error: "Classe indisponible pour l’année active." as const };
    const enrollments = await tx.enrollment.findMany({
      where: { schoolId: session.schoolId!, schoolYearId: year.id, classId },
      orderBy: [{ student: { lastName: "asc" } }, { student: { firstName: "asc" } }],
      include: { student: { select: { id: true, enrollment: true, firstName: true, lastName: true } } },
    });
    const studentIds = enrollments.map(({ studentId }) => studentId);
    const attendance = studentIds.length
      ? await tx.attendance.findMany({
        where: { schoolId: session.schoolId!, date: dateOnly(date), studentId: { in: studentIds } },
        select: { studentId: true, status: true, arrivedAt: true, leftAt: true, justification: true },
      })
      : [];
    const byStudent = new Map(attendance.map((row) => [row.studentId, row]));
    return {
      class: schoolClass,
      date,
      schoolYear: year.name,
      students: enrollments.map(({ student }) => {
        const row = byStudent.get(student.id);
        return {
          ...student,
          attendance: row ? {
            status: row.status,
            arrivedAt: timeLabel(row.arrivedAt),
            leftAt: timeLabel(row.leftAt),
            justification: row.justification,
          } : null,
        };
      }),
    };
  });
  if ("error" in data && data.error) {
    const status = data.error.startsWith("Aucune") ? 409 : data.error.startsWith("La date") ? 400 : 404;
    return NextResponse.json({ error: data.error }, { status });
  }
  return NextResponse.json(data);
}

export async function POST(request: Request) {
  const session = await requireRole(["SCHOOL_ADMIN", "DIRECTION", "SUPERVISOR"]);
  if (!session?.schoolId) return NextResponse.json({ error: "Accès réservé au personnel de l’école." }, { status: 403 });
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "Requête JSON invalide." }, { status: 400 });
  }
  const parsed = saveSchema.safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: "Saisie des présences invalide." }, { status: 400 });
  const { classId, date, entries } = parsed.data;
  if (new Set(entries.map(({ studentId }) => studentId)).size !== entries.length) {
    return NextResponse.json({ error: "Un élève figure plusieurs fois dans la saisie." }, { status: 400 });
  }
  if (date > new Date().toISOString().slice(0, 10)) {
    return NextResponse.json({ error: "Les présences ne peuvent pas être enregistrées dans le futur." }, { status: 400 });
  }
  for (const entry of entries) {
    const arrivedAt = entry.arrivedAt ?? null;
    const leftAt = entry.leftAt ?? null;
    const justification = entry.justification?.trim() || null;
    if (entry.status === "LATE" && !arrivedAt) {
      return NextResponse.json({ error: "L’heure d’arrivée est obligatoire pour un retard." }, { status: 400 });
    }
    if ((entry.status === "ABSENT" || entry.status === "EXCUSED") && (arrivedAt || leftAt)) {
      return NextResponse.json({ error: "Un élève absent ne peut pas avoir d’heure d’arrivée ou de départ." }, { status: 400 });
    }
    if (entry.status === "EXCUSED" && !justification) {
      return NextResponse.json({ error: "Un justificatif est obligatoire pour une absence justifiée." }, { status: 400 });
    }
    if (leftAt && !arrivedAt) {
      return NextResponse.json({ error: "Une heure d’arrivée est nécessaire avant l’heure de départ." }, { status: 400 });
    }
    if (arrivedAt && leftAt && leftAt < arrivedAt) {
      return NextResponse.json({ error: "L’heure de départ doit suivre l’heure d’arrivée." }, { status: 400 });
    }
  }

  const schoolId = session.schoolId;
  try {
    const saved = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.school_id', ${schoolId}, true)`;
      await tx.$executeRaw`SELECT set_config('app.role', ${session.role}, true)`;
      const year = await tx.schoolYear.findFirst({
        where: { schoolId, active: true },
        select: { id: true, name: true, startDate: true, endDate: true },
      });
      if (!year) throw new Error("ACTIVE_YEAR_REQUIRED");
      const schoolClass = await tx.schoolClass.findFirst({
        where: { id: classId, schoolId, schoolYearId: year.id },
        select: { id: true },
      });
      if (!schoolClass) throw new Error("CLASS_NOT_AVAILABLE");
      const requestedDate = dateOnly(date);
      if (requestedDate < new Date(`${year.startDate.toISOString().slice(0, 10)}T00:00:00.000Z`)
        || requestedDate > new Date(`${year.endDate.toISOString().slice(0, 10)}T00:00:00.000Z`)) {
        throw new Error("DATE_OUTSIDE_SCHOOL_YEAR");
      }
      const studentIds = entries.map(({ studentId }) => studentId);
      const roster = await tx.enrollment.findMany({
        where: { schoolId, schoolYearId: year.id, classId, studentId: { in: studentIds } },
        select: { studentId: true },
      });
      if (roster.length !== studentIds.length) throw new Error("STUDENT_NOT_IN_CLASS");

      let changed = 0;
      for (const entry of entries) {
        const arrivedAt = timeOnDate(date, entry.arrivedAt);
        const leftAt = timeOnDate(date, entry.leftAt);
        const justification = entry.justification?.trim() || null;
        await tx.attendance.upsert({
          where: { schoolId_studentId_date: { schoolId, studentId: entry.studentId, date: requestedDate } },
          create: {
            schoolId,
            studentId: entry.studentId,
            date: requestedDate,
            status: entry.status,
            arrivedAt,
            leftAt,
            justification,
          },
          update: { status: entry.status, arrivedAt, leftAt, justification },
        });
        changed += 1;
      }
      await tx.auditLog.create({
        data: {
          schoolId,
          actorId: session.id,
          action: "ATTENDANCE_SAVED",
          details: { classId, date, count: changed },
        },
      });
      return { date, schoolYear: year.name, changed };
    });
    return NextResponse.json(saved);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "ACTIVE_YEAR_REQUIRED") return NextResponse.json({ error: "Aucune année scolaire active n’est configurée." }, { status: 409 });
      if (error.message === "CLASS_NOT_AVAILABLE") return NextResponse.json({ error: "Classe indisponible pour l’année active." }, { status: 404 });
      if (error.message === "DATE_OUTSIDE_SCHOOL_YEAR") return NextResponse.json({ error: "La date choisie est en dehors de l’année scolaire active." }, { status: 400 });
      if (error.message === "STUDENT_NOT_IN_CLASS") return NextResponse.json({ error: "La saisie contient un élève qui n’est pas inscrit dans cette classe." }, { status: 400 });
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "Les présences ont été modifiées en parallèle. Rechargez la liste." }, { status: 409 });
    }
    throw error;
  }
}
