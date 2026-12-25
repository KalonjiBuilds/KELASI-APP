import { Prisma } from "@prisma/client";
import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { averageGradePercentage } from "@/lib/grade-calculations";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const actionSchema = z.object({
  action: z.enum(["PUBLISH", "UNPUBLISH"]),
  classId: z.string().min(1),
  period: z.number().int().min(1).max(3),
}).strict();

function periodNumber(value: string | null) {
  const period = Number.parseInt(value ?? "", 10);
  return Number.isInteger(period) && period >= 1 && period <= 3 ? period : null;
}

export async function GET(request: Request) {
  const session = await requireRole(["SCHOOL_ADMIN", "DIRECTION"]);
  if (!session?.schoolId) return NextResponse.json({ error: "Accès réservé à la direction de l’école." }, { status: 403 });
  const url = new URL(request.url);
  const classId = url.searchParams.get("classId");
  const period = periodNumber(url.searchParams.get("period"));
  if (!classId || !period) return NextResponse.json({ error: "Choisissez une classe et une période valide." }, { status: 400 });
  const schoolId = session.schoolId;

  const data = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.school_id', ${schoolId}, true)`;
    const year = await tx.schoolYear.findFirst({ where: { schoolId, active: true }, select: { id: true, name: true } });
    if (!year) return { error: "Aucune année scolaire active n’est configurée." as const };
    const schoolClass = await tx.schoolClass.findFirst({
      where: { id: classId, schoolId, schoolYearId: year.id },
      select: { id: true, name: true, promotion: { select: { cycle: { select: { code: true } } } } },
    });
    if (!schoolClass) return { error: "Classe introuvable pour l’année active." as const };
    const enrollments = await tx.enrollment.findMany({
      where: { schoolId, schoolYearId: year.id, classId },
      orderBy: [{ student: { lastName: "asc" } }, { student: { firstName: "asc" } }],
      include: { student: { select: { id: true, enrollment: true, firstName: true, lastName: true } } },
    });
    const studentIds = enrollments.map(({ studentId }) => studentId);
    const [grades, reports] = studentIds.length
      ? await Promise.all([
        tx.grade.findMany({ where: { schoolId, schoolYearId: year.id, period, studentId: { in: studentIds } }, include: { subject: { select: { maxPoints: true } } } }),
        tx.reportCard.findMany({ where: { schoolId, schoolYearId: year.id, period, studentId: { in: studentIds } }, select: { studentId: true, verificationCode: true, publishedAt: true } }),
      ])
      : [[], []];
    const gradesByStudent = new Map<string, typeof grades>();
    for (const grade of grades) {
      const items = gradesByStudent.get(grade.studentId) ?? [];
      items.push(grade);
      gradesByStudent.set(grade.studentId, items);
    }
    const reportsByStudent = new Map(reports.map((report) => [report.studentId, report]));
    const students = enrollments.map(({ student }) => {
      const studentGrades = gradesByStudent.get(student.id) ?? [];
      const report = reportsByStudent.get(student.id);
      return {
        ...student,
        gradesCount: studentGrades.length,
        average: schoolClass.promotion?.cycle.code === "MATERNELLE"
          ? null
          : averageGradePercentage(studentGrades.map((grade) => ({
            value: grade.value === null ? null : Number(grade.value),
            maxPoints: Number(grade.subject.maxPoints),
          }))),
        publishedAt: report?.publishedAt?.toISOString() ?? null,
        verificationCode: report?.publishedAt ? report.verificationCode : null,
      };
    });
    return {
      class: { id: schoolClass.id, name: schoolClass.name, cycleCode: schoolClass.promotion?.cycle.code ?? null },
      schoolYear: year.name,
      period,
      students,
      canPublish: students.length > 0 && students.every((student) => student.gradesCount > 0),
    };
  });
  if ("error" in data && data.error) {
    return NextResponse.json({ error: data.error }, { status: data.error.startsWith("Aucune") ? 409 : 404 });
  }
  return NextResponse.json(data);
}

export async function POST(request: Request) {
  const session = await requireRole(["SCHOOL_ADMIN", "DIRECTION"]);
  if (!session?.schoolId) return NextResponse.json({ error: "Accès réservé à la direction de l’école." }, { status: 403 });
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "Requête JSON invalide." }, { status: 400 });
  }
  const parsed = actionSchema.safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: "Publication de bulletin invalide." }, { status: 400 });
  const schoolId = session.schoolId;

  try {
    const outcome = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.school_id', ${schoolId}, true)`;
      await tx.$executeRaw`SELECT set_config('app.role', ${session.role}, true)`;
      const [year, school, schoolClass] = await Promise.all([
        tx.schoolYear.findFirst({ where: { schoolId, active: true }, select: { id: true, name: true } }),
        tx.school.findUnique({ where: { id: schoolId }, select: { id: true } }),
        tx.schoolClass.findFirst({ where: { id: parsed.data.classId, schoolId }, select: { id: true, schoolYearId: true } }),
      ]);
      if (!year) throw new Error("ACTIVE_YEAR_REQUIRED");
      if (!schoolClass || schoolClass.schoolYearId !== year.id) throw new Error("CLASS_NOT_AVAILABLE");
      if (!school) throw new Error("SCHOOL_NOT_FOUND");
      const enrollments = await tx.enrollment.findMany({
        where: { schoolId, schoolYearId: year.id, classId: schoolClass.id },
        select: { studentId: true },
      });
      const studentIds = enrollments.map(({ studentId }) => studentId);
      if (!studentIds.length) throw new Error("EMPTY_CLASS");

      if (parsed.data.action === "UNPUBLISH") {
        const result = await tx.reportCard.updateMany({
          where: { schoolId, schoolYearId: year.id, period: parsed.data.period, studentId: { in: studentIds }, publishedAt: { not: null } },
          data: { publishedAt: null },
        });
        await tx.auditLog.create({
          data: { schoolId, actorId: session.id, action: "REPORT_CARDS_UNPUBLISHED", details: { classId: schoolClass.id, period: parsed.data.period, count: result.count } },
        });
        return { action: parsed.data.action, count: result.count };
      }

      const grades = await tx.grade.findMany({
        where: { schoolId, schoolYearId: year.id, period: parsed.data.period, studentId: { in: studentIds } },
        select: { studentId: true },
      });
      const gradedStudents = new Set(grades.map(({ studentId }) => studentId));
      if (studentIds.some((studentId) => !gradedStudents.has(studentId))) throw new Error("GRADES_INCOMPLETE");

      const publishedAt = new Date();
      for (const studentId of studentIds) {
        const verificationCode = `KLS-${school.id}-${year.name.replace(/[^a-z0-9]/gi, "")}-P${parsed.data.period}-${randomBytes(4).toString("hex").toUpperCase()}`;
        await tx.reportCard.upsert({
          where: {
            schoolId_studentId_schoolYearId_period: {
              schoolId,
              studentId,
              schoolYearId: year.id,
              period: parsed.data.period,
            },
          },
          create: { schoolId, studentId, schoolYearId: year.id, period: parsed.data.period, verificationCode, publishedAt },
          update: { verificationCode, publishedAt },
        });
      }
      await tx.auditLog.create({
        data: { schoolId, actorId: session.id, action: "REPORT_CARDS_PUBLISHED", details: { classId: schoolClass.id, period: parsed.data.period, count: studentIds.length } },
      });
      return { action: parsed.data.action, count: studentIds.length };
    });
    return NextResponse.json(outcome);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "ACTIVE_YEAR_REQUIRED") return NextResponse.json({ error: "Aucune année scolaire active n’est configurée." }, { status: 409 });
      if (error.message === "CLASS_NOT_AVAILABLE") return NextResponse.json({ error: "Classe introuvable pour l’année active." }, { status: 404 });
      if (error.message === "SCHOOL_NOT_FOUND") return NextResponse.json({ error: "École introuvable." }, { status: 404 });
      if (error.message === "EMPTY_CLASS") return NextResponse.json({ error: "Cette classe ne contient aucun élève inscrit." }, { status: 409 });
      if (error.message === "GRADES_INCOMPLETE") return NextResponse.json({ error: "Chaque élève doit avoir au moins une note ou appréciation avant la publication." }, { status: 409 });
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "Un code de vérification existe déjà. Relancez la publication." }, { status: 409 });
    }
    throw error;
  }
}
