import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { createStudentWithActivationCode } from "@/lib/student-admissions";
import { prisma } from "@/lib/prisma";

const enrollmentSchema = z.string().trim().min(3).max(30).regex(/^[a-z0-9-]+$/i).transform((value) => value.toUpperCase());
const createSchema = z.object({
  firstName: z.string().trim().min(2).max(60),
  lastName: z.string().trim().min(2).max(60),
  enrollment: enrollmentSchema,
  classId: z.string().min(1),
  birthDate: z.preprocess((value) => value === "" ? undefined : value, z.iso.date().optional()),
}).strict();

const pageSize = 50;

export async function GET(request: Request) {
  const session = await requireRole(["SCHOOL_ADMIN", "DIRECTION"]);
  if (!session?.schoolId) return NextResponse.json({ error: "Accès réservé à la direction de l’école." }, { status: 403 });
  const schoolId = session.schoolId;
  const url = new URL(request.url);
  const parsedPage = Number.parseInt(url.searchParams.get("page") ?? "1", 10);
  const page = Number.isFinite(parsedPage) ? Math.min(2000, Math.max(1, parsedPage)) : 1;
  const query = (url.searchParams.get("q") ?? "").trim().slice(0, 100);

  const result = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.school_id', ${schoolId}, true)`;
    const year = await tx.schoolYear.findFirst({ where: { schoolId, active: true }, select: { id: true, name: true } });
    const where = {
      schoolId,
      ...(query ? {
        OR: [
          { firstName: { contains: query, mode: "insensitive" as const } },
          { lastName: { contains: query, mode: "insensitive" as const } },
          { enrollment: { contains: query, mode: "insensitive" as const } },
        ],
      } : {}),
    };
    const [students, total] = await Promise.all([
      tx.student.findMany({
        where,
        orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          enrollments: {
            where: { schoolId, schoolYearId: year?.id ?? "__no_active_year__" },
            take: 1,
            include: { class: { select: { id: true, name: true } } },
          },
        },
      }),
      tx.student.count({ where }),
    ]);
    return {
      students: students.map((student) => ({
        id: student.id,
        enrollment: student.enrollment,
        firstName: student.firstName,
        lastName: student.lastName,
        birthDate: student.birthDate?.toISOString().slice(0, 10) ?? null,
        active: student.active,
        hasStudentAccess: Boolean(student.userId),
        className: student.enrollments[0]?.class.name ?? null,
      })),
      total,
      schoolYear: year?.name ?? null,
    };
  });

  return NextResponse.json({
    ...result,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(result.total / pageSize)),
  });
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
  const parsed = createSchema.safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: "Informations de l’élève invalides." }, { status: 400 });

  const schoolId = session.schoolId;
  try {
    const created = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.school_id', ${schoolId}, true)`;
      await tx.$executeRaw`SELECT set_config('app.role', ${session.role}, true)`;
      const year = await tx.schoolYear.findFirst({ where: { schoolId, active: true } });
      if (!year) throw new Error("ACTIVE_YEAR_REQUIRED");
      const schoolClass = await tx.schoolClass.findFirst({
        where: { id: parsed.data.classId, schoolId, schoolYearId: year.id, promotionId: { not: null } },
        select: { id: true },
      });
      if (!schoolClass) throw new Error("CLASS_NOT_AVAILABLE");
      const student = await createStudentWithActivationCode(tx, {
        schoolId,
        schoolYearId: year.id,
        classId: schoolClass.id,
        enrollment: parsed.data.enrollment,
        firstName: parsed.data.firstName,
        lastName: parsed.data.lastName,
        ...(parsed.data.birthDate ? { birthDate: new Date(`${parsed.data.birthDate}T00:00:00.000Z`) } : {}),
      });
      await tx.auditLog.create({
        data: {
          schoolId,
          actorId: session.id,
          action: "STUDENT_ENROLLED",
          details: { enrollment: student.student.enrollment, classId: schoolClass.id, schoolYearId: year.id },
        },
      });
      return student;
    });
    return NextResponse.json({
      id: created.student.id,
      activationCode: created.code,
      expiresAt: created.expiresAt,
    }, { status: 201 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "Ce matricule existe déjà dans l’école." }, { status: 409 });
    }
    if (error instanceof Error && error.message === "ACTIVE_YEAR_REQUIRED") {
      return NextResponse.json({ error: "Configurez une année scolaire active avant d’inscrire des élèves." }, { status: 409 });
    }
    if (error instanceof Error && error.message === "CLASS_NOT_AVAILABLE") {
      return NextResponse.json({ error: "Choisissez une classe structurée de l’année scolaire active." }, { status: 400 });
    }
    throw error;
  }
}
