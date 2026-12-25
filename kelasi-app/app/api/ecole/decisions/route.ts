import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  studentId: z.string().min(1),
  type: z.enum(["ADMITTED", "POSTPONED", "EXCLUDED", "SANCTION"]),
  reason: z.string().trim().min(3).max(500),
  decidedAt: z.string().datetime(),
}).strict();

export async function GET(request: Request) {
  const session = await requireRole(["SCHOOL_ADMIN", "DIRECTION"]);
  if (!session?.schoolId) return NextResponse.json({ error: "Accès réservé à la direction de l’école." }, { status: 403 });
  const requestedClassId = new URL(request.url).searchParams.get("classId");
  const data = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.school_id', ${session.schoolId!}, true)`;
    const year = await tx.schoolYear.findFirst({
      where: { schoolId: session.schoolId!, active: true },
      select: { id: true, name: true },
    });
    if (!year) return { error: "Aucune année scolaire active n’est configurée." as const };
    const classes = await tx.schoolClass.findMany({
      where: { schoolId: session.schoolId!, schoolYearId: year.id },
      orderBy: { name: "asc" },
      take: 500,
      select: { id: true, name: true },
    });
    const enrolledClass = !requestedClassId && classes.length
      ? await tx.enrollment.findFirst({
        where: { schoolId: session.schoolId!, schoolYearId: year.id },
        select: { classId: true },
      })
      : null;
    const selectedClass = classes.find(({ id }) => id === requestedClassId)
      ?? (!requestedClassId
        ? classes.find(({ id }) => id === enrolledClass?.classId) ?? classes[0]
        : null);
    if (!selectedClass) return { classes, selectedClassId: null, students: [], decisions: [], schoolYear: year.name };
    const enrollments = await tx.enrollment.findMany({
      where: { schoolId: session.schoolId!, schoolYearId: year.id, classId: selectedClass.id },
      orderBy: [{ student: { lastName: "asc" } }, { student: { firstName: "asc" } }],
      take: 500,
      include: { student: { select: { id: true, enrollment: true, firstName: true, lastName: true } } },
    });
    const studentIds = enrollments.map(({ studentId }) => studentId);
    const decisions = studentIds.length
      ? await tx.decision.findMany({
        where: { schoolId: session.schoolId!, studentId: { in: studentIds } },
        orderBy: { decidedAt: "desc" },
        take: 100,
        include: { student: { select: { id: true, firstName: true, lastName: true, enrollment: true } } },
      })
      : [];
    return {
      classes,
      selectedClassId: selectedClass.id,
      students: enrollments.map(({ student }) => student),
      decisions,
      schoolYear: year.name,
    };
  });
  if ("error" in data) return NextResponse.json({ error: data.error }, { status: 409 });
  return NextResponse.json(data);
}

export async function POST(request: Request) {
  const session = await requireRole(["SCHOOL_ADMIN", "DIRECTION"]);
  if (!session?.schoolId) return NextResponse.json({ error: "Accès réservé à une école." }, { status: 403 });
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "Requête JSON invalide." }, { status: 400 });
  }
  const body = schema.safeParse(input);
  if (!body.success) return NextResponse.json({ error: "Décision invalide." }, { status: 400 });

  const schoolId = session.schoolId;
  try {
    const outcome = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.school_id', ${schoolId}, true)`;
      await tx.$executeRaw`SELECT set_config('app.role', ${session.role}, true)`;
      const year = await tx.schoolYear.findFirst({ where: { schoolId, active: true }, select: { id: true } });
      if (!year) throw new Error("ACTIVE_YEAR_REQUIRED");
      const enrollment = await tx.enrollment.findFirst({
        where: {
          schoolId,
          schoolYearId: year.id,
          studentId: body.data.studentId,
          student: { active: true },
        },
        select: { studentId: true },
      });
      if (!enrollment) throw new Error("STUDENT_NOT_ENROLLED");
      const decision = await tx.decision.create({
        data: {
          schoolId,
          studentId: body.data.studentId,
          type: body.data.type,
          reason: body.data.reason,
          decidedAt: new Date(body.data.decidedAt),
          authorId: session.id,
        },
        select: { id: true, type: true, reason: true, decidedAt: true },
      });
      await tx.auditLog.create({
        data: {
          schoolId,
          actorId: session.id,
          action: "DECISION_CREATED",
          details: { decisionId: decision.id, studentId: body.data.studentId, type: body.data.type },
        },
      });
      return decision;
    });
    return NextResponse.json({ decision: outcome }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "ACTIVE_YEAR_REQUIRED") {
      return NextResponse.json({ error: "Aucune année scolaire active n’est configurée." }, { status: 409 });
    }
    if (error instanceof Error && error.message === "STUDENT_NOT_ENROLLED") {
      return NextResponse.json({ error: "Cet élève n’est pas inscrit dans l’école pour l’année active." }, { status: 404 });
    }
    throw error;
  }
}
