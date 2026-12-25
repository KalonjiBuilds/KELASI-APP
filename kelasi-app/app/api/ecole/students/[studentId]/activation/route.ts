import { NextResponse } from "next/server";
import { generateActivationCode, hashActivationCode, requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ studentId: string }> },
) {
  const session = await requireRole(["SCHOOL_ADMIN", "DIRECTION"]);
  if (!session?.schoolId) return NextResponse.json({ error: "Accès réservé à la direction de l’école." }, { status: 403 });
  const { studentId } = await params;
  const schoolId = session.schoolId;

  const result = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.school_id', ${schoolId}, true)`;
    await tx.$executeRaw`SELECT set_config('app.role', ${session.role}, true)`;
    const lockedStudents = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT "id"
      FROM "Student"
      WHERE "id" = ${studentId}
        AND "schoolId" = ${schoolId}
      FOR UPDATE
    `;
    if (!lockedStudents.length) return { error: "STUDENT_NOT_FOUND" as const };
    const student = await tx.student.findFirst({ where: { id: studentId, schoolId } });
    if (!student) return { error: "STUDENT_NOT_FOUND" as const };
    if (!student.active) return { error: "STUDENT_INACTIVE" as const };
    if (student.userId) return { error: "ACCESS_ALREADY_ACTIVE" as const };

    const now = new Date();
    await tx.activationCode.updateMany({
      where: { studentId, schoolId, usedAt: null, revokedAt: null, expiresAt: { gt: now } },
      data: { revokedAt: now },
    });
    const code = generateActivationCode();
    const expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    await tx.activationCode.create({
      data: { schoolId, studentId, codeHash: hashActivationCode(code), expiresAt },
    });
    await tx.auditLog.create({
      data: {
        schoolId,
        actorId: session.id,
        action: "STUDENT_ACTIVATION_CODE_ISSUED",
        details: { enrollment: student.enrollment },
      },
    });
    return { code, expiresAt };
  });

  if ("error" in result) {
    if (result.error === "STUDENT_NOT_FOUND") {
      return NextResponse.json({ error: "Élève introuvable." }, { status: 404 });
    }
    if (result.error === "STUDENT_INACTIVE") {
      return NextResponse.json({ error: "Un élève inactif ne peut pas recevoir de code." }, { status: 409 });
    }
    return NextResponse.json({ error: "Cet élève a déjà un accès personnel." }, { status: 409 });
  }
  return NextResponse.json({ activationCode: result.code, expiresAt: result.expiresAt });
}
