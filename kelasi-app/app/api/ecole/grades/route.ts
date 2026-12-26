import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const appreciationSchema = z.enum(["ACQUIS", "EN_COURS", "A_RENFORCER"]);
const entrySchema = z.object({
  studentId: z.string().min(1),
  value: z.number().finite().min(0).max(10000).nullable().optional(),
  appreciation: appreciationSchema.nullable().optional(),
}).strict();
const saveSchema = z.object({
  classId: z.string().min(1),
  subjectId: z.string().min(1),
  period: z.number().int().min(1).max(4),
  entries: z.array(entrySchema).min(1).max(500),
}).strict();

function periodNumber(value: string | null) {
  const period = Number.parseInt(value ?? "", 10);
  return Number.isInteger(period) && period >= 1 && period <= 4 ? period : null;
}

export async function GET(request: Request) {
  const session = await requireRole(["SCHOOL_ADMIN", "DIRECTION", "TEACHER"]);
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
      where: { id: classId, schoolId, schoolYearId: year.id, promotion: { isNot: null } },
      select: { id: true, name: true, promotion: { select: { cycle: { select: { code: true } } } } },
    });
    if (!schoolClass) return { error: "Classe indisponible pour l’année active." as const };
    const [subjects, enrollments] = await Promise.all([
      tx.subject.findMany({ where: { schoolId }, orderBy: { name: "asc" }, select: { id: true, name: true, maxPoints: true } }),
      tx.enrollment.findMany({
        where: { schoolId, schoolYearId: year.id, classId },
        orderBy: [{ student: { lastName: "asc" } }, { student: { firstName: "asc" } }],
        include: { student: { select: { id: true, enrollment: true, firstName: true, lastName: true } } },
      }),
    ]);
    const studentIds = enrollments.map(({ studentId }) => studentId);
    const grades = studentIds.length
      ? await tx.grade.findMany({
        where: { schoolId, schoolYearId: year.id, period, studentId: { in: studentIds } },
        select: { studentId: true, subjectId: true, value: true, appreciation: true, updatedAt: true },
      })
      : [];
    const gradesByStudent = new Map<string, Record<string, { value: number | null; appreciation: string | null; updatedAt: string }>>();
    for (const grade of grades) {
      const subjectGrades = gradesByStudent.get(grade.studentId) ?? {};
      subjectGrades[grade.subjectId] = {
        value: grade.value === null ? null : Number(grade.value),
        appreciation: grade.appreciation,
        updatedAt: grade.updatedAt.toISOString(),
      };
      gradesByStudent.set(grade.studentId, subjectGrades);
    }
    return {
      class: { id: schoolClass.id, name: schoolClass.name, cycleCode: schoolClass.promotion!.cycle.code },
      schoolYear: year.name,
      period,
      subjects: subjects.map((subject) => ({ ...subject, maxPoints: Number(subject.maxPoints) })),
      students: enrollments.map(({ student, studentId }) => ({
        ...student,
        grades: gradesByStudent.get(studentId) ?? {},
      })),
    };
  });
  if ("error" in data && data.error) {
    const status = data.error.startsWith("Aucune") ? 409 : 404;
    return NextResponse.json({ error: data.error }, { status });
  }
  return NextResponse.json(data);
}

export async function POST(request: Request) {
  const session = await requireRole(["SCHOOL_ADMIN", "DIRECTION", "TEACHER"]);
  if (!session?.schoolId) return NextResponse.json({ error: "Accès réservé à la direction de l’école." }, { status: 403 });
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "Requête JSON invalide." }, { status: 400 });
  }
  const parsed = saveSchema.safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: "Saisie de notes invalide." }, { status: 400 });
  if (new Set(parsed.data.entries.map((entry) => entry.studentId)).size !== parsed.data.entries.length) {
    return NextResponse.json({ error: "Un élève est présent plusieurs fois dans la saisie." }, { status: 400 });
  }

  const schoolId = session.schoolId;
  try {
    const saved = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.school_id', ${schoolId}, true)`;
      await tx.$executeRaw`SELECT set_config('app.role', ${session.role}, true)`;
      const year = await tx.schoolYear.findFirst({ where: { schoolId, active: true }, select: { id: true, name: true } });
      if (!year) throw new Error("ACTIVE_YEAR_REQUIRED");
      const schoolClass = await tx.schoolClass.findFirst({
        where: { id: parsed.data.classId, schoolId, schoolYearId: year.id, promotion: { isNot: null } },
        select: { id: true, promotion: { select: { cycle: { select: { code: true } } } } },
      });
      if (!schoolClass) throw new Error("CLASS_NOT_AVAILABLE");
      const subject = await tx.subject.findFirst({
        where: { id: parsed.data.subjectId, schoolId },
        select: { id: true, name: true, maxPoints: true },
      });
      if (!subject) throw new Error("SUBJECT_NOT_AVAILABLE");

      const studentIds = parsed.data.entries.map(({ studentId }) => studentId);
      const roster = await tx.enrollment.findMany({
        where: { schoolId, schoolYearId: year.id, classId: schoolClass.id, studentId: { in: studentIds } },
        select: { studentId: true },
      });
      if (roster.length !== studentIds.length) throw new Error("STUDENT_NOT_IN_CLASS");
      const published = await tx.reportCard.findFirst({
        where: { schoolId, schoolYearId: year.id, period: parsed.data.period, publishedAt: { not: null }, studentId: { in: studentIds } },
        select: { id: true },
      });
      if (published) throw new Error("BULLETIN_ALREADY_PUBLISHED");

      const isKindergarten = schoolClass.promotion?.cycle.code === "MATERNELLE";
      const maxPoints = Number(subject.maxPoints);
      for (const entry of parsed.data.entries) {
        if (isKindergarten) {
          if (!entry.appreciation || entry.value !== undefined && entry.value !== null) throw new Error("APPRECIATION_REQUIRED");
        } else if (entry.value === undefined || entry.value === null || entry.appreciation !== undefined && entry.appreciation !== null) {
          throw new Error("NUMERIC_GRADE_REQUIRED");
        } else if (entry.value > maxPoints) {
          throw new Error("GRADE_EXCEEDS_MAXIMUM");
        }
      }

      let changed = 0;
      for (const entry of parsed.data.entries) {
        const value = isKindergarten ? null : new Prisma.Decimal(entry.value!.toFixed(2));
        const appreciation = isKindergarten ? entry.appreciation! : null;
        const where = {
          schoolId_studentId_subjectId_schoolYearId_period: {
            schoolId,
            studentId: entry.studentId,
            subjectId: subject.id,
            schoolYearId: year.id,
            period: parsed.data.period,
          },
        };
        const current = await tx.grade.findUnique({ where });
        const sameValue = current && (
          current.value === null && value === null
          || current.value !== null && value !== null && current.value.equals(value)
        );
        if (current && sameValue && current.appreciation === appreciation) continue;
        if (current) {
          await tx.grade.update({
            where: { id: current.id },
            data: { value, appreciation, authorId: session.id },
          });
          await tx.gradeHistory.create({
            data: {
              schoolId,
              gradeId: current.id,
              authorId: session.id,
              oldValue: current.value,
              newValue: value,
              oldAppreciation: current.appreciation,
              newAppreciation: appreciation,
            },
          });
        } else {
          const created = await tx.grade.create({
            data: {
              schoolId,
              schoolYearId: year.id,
              studentId: entry.studentId,
              subjectId: subject.id,
              period: parsed.data.period,
              value,
              appreciation,
              authorId: session.id,
            },
          });
          await tx.gradeHistory.create({
            data: {
              schoolId,
              gradeId: created.id,
              authorId: session.id,
              oldValue: null,
              newValue: value,
              oldAppreciation: null,
              newAppreciation: appreciation,
            },
          });
        }
        changed += 1;
      }
      await tx.auditLog.create({
        data: {
          schoolId,
          actorId: session.id,
          action: "GRADES_SAVED",
          details: { classId: schoolClass.id, subjectId: subject.id, period: parsed.data.period, changed },
        },
      });
      return { changed, schoolYear: year.name };
    });
    return NextResponse.json(saved);
  } catch (error) {
    if (error instanceof Error) {
      const errors = {
        ACTIVE_YEAR_REQUIRED: ["Aucune année scolaire active n’est configurée.", 409],
        CLASS_NOT_AVAILABLE: ["Classe indisponible pour l’année active.", 404],
        SUBJECT_NOT_AVAILABLE: ["Cours introuvable dans l’école.", 404],
        STUDENT_NOT_IN_CLASS: ["La liste contient un élève qui n’est pas inscrit dans cette classe.", 400],
        BULLETIN_ALREADY_PUBLISHED: ["Dépubliez d’abord les bulletins concernés avant de modifier les notes.", 409],
        APPRECIATION_REQUIRED: ["Choisissez une appréciation pour chaque élève de maternelle.", 400],
        NUMERIC_GRADE_REQUIRED: ["Saisissez une note numérique pour chaque élève.", 400],
        GRADE_EXCEEDS_MAXIMUM: ["Une note dépasse le maximum du cours.", 400],
      } as const;
      if (error.message in errors) {
        const [message, status] = errors[error.message as keyof typeof errors];
        return NextResponse.json({ error: message }, { status });
      }
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "La saisie a été modifiée en parallèle. Rechargez la grille." }, { status: 409 });
    }
    throw error;
  }
}
