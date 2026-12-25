import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { parseStudentCsv } from "@/lib/student-csv";
import { createStudentWithActivationCode, validateStudentImport } from "@/lib/student-admissions";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  action: z.enum(["preview", "confirm"]),
  csv: z.string(),
}).strict();

export async function POST(request: Request) {
  const session = await requireRole(["SCHOOL_ADMIN", "DIRECTION"]);
  if (!session?.schoolId) return NextResponse.json({ error: "Accès réservé à la direction de l’école." }, { status: 403 });

  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "Requête JSON invalide." }, { status: 400 });
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: "Fichier CSV invalide." }, { status: 400 });

  const csv = parseStudentCsv(parsed.data.csv);
  if (csv.errors.length) return NextResponse.json({ errors: csv.errors }, { status: 400 });
  const schoolId = session.schoolId;

  try {
    const outcome = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.school_id', ${schoolId}, true)`;
      await tx.$executeRaw`SELECT set_config('app.role', ${session.role}, true)`;
      const validation = await validateStudentImport(tx, schoolId, csv.rows);
      if (parsed.data.action === "preview" || validation.errors.length || !validation.yearId) {
        return { validation };
      }

      const issuedCodes: Array<{ line: number; enrollment: string; code: string; expiresAt: Date }> = [];
      for (const row of validation.validRows) {
        const created = await createStudentWithActivationCode(tx, {
          schoolId,
          schoolYearId: validation.yearId,
          classId: row.classId,
          enrollment: row.enrollment,
          firstName: row.firstName,
          lastName: row.lastName,
        });
        issuedCodes.push({
          line: row.line,
          enrollment: created.student.enrollment,
          code: created.code,
          expiresAt: created.expiresAt,
        });
      }
      await tx.auditLog.create({
        data: {
          schoolId,
          actorId: session.id,
          action: "STUDENTS_IMPORTED",
          details: { count: issuedCodes.length, schoolYearId: validation.yearId },
        },
      });
      return { validation, issuedCodes };
    });

    if (outcome.validation.errors.length || !outcome.validation.yearId) {
      return NextResponse.json({
        errors: outcome.validation.errors.length
          ? outcome.validation.errors
          : ["Aucune année scolaire active n’est configurée."],
      }, { status: 422 });
    }
    if (parsed.data.action === "preview") {
      return NextResponse.json({
        total: csv.rows.length,
        valid: outcome.validation.validRows.length,
        errors: [],
        rows: outcome.validation.validRows.map(({ line, firstName, lastName, enrollment, className }) => ({
          line, firstName, lastName, enrollment, className,
        })),
      });
    }
    return NextResponse.json({ imported: outcome.issuedCodes?.length ?? 0, activationCodes: outcome.issuedCodes }, { status: 201 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "Un matricule est déjà utilisé. Prévisualisez à nouveau le fichier avant de confirmer." }, { status: 409 });
    }
    throw error;
  }
}
