import { NextResponse } from "next/server";
import { z } from "zod";
import { hashActivationCode, hashPassword, requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  code: z.string().trim().min(6).max(12),
  email: z.email(),
  password: z.string().min(8),
});

export async function POST(request: Request) {
  const session = await requireRole(["PARENT"]);
  if (!session) {
    return NextResponse.json({ error: "Connexion requise." }, { status: 401 });
  }
  const body = schema.safeParse(await request.json());
  if (!body.success) {
    return NextResponse.json({ error: "Données d’activation invalides." }, { status: 400 });
  }

  const codeHash = hashActivationCode(body.data.code.toUpperCase());
  const activation = await prisma.activationCode.findFirst({
    where: { codeHash, usedAt: null, expiresAt: { gt: new Date() } },
  });
  if (!activation) {
    return NextResponse.json({ error: "Code invalide, déjà utilisé ou expiré." }, { status: 404 });
  }

  const student = await prisma.student.findUnique({ where: { id: activation.studentId } });
  if (!student) {
    return NextResponse.json({ error: "Élève introuvable." }, { status: 404 });
  }

  const role = await prisma.role.findUniqueOrThrow({ where: { name: "STUDENT" } });
  await prisma.$transaction(async (tx) => {
    await tx.activationCode.update({
      where: { id: activation.id },
      data: { usedAt: new Date() },
    });
    const studentUser = await tx.user.upsert({
      where: { email: body.data.email.toLowerCase() },
      update: {},
      create: {
        email: body.data.email.toLowerCase(),
        fullName: `${student.firstName} ${student.lastName}`,
        passwordHash: await hashPassword(body.data.password),
        schoolId: activation.schoolId,
        roleId: role.id,
      },
    });
    await tx.student.update({
      where: { id: student.id },
      data: { userId: studentUser.id },
    });
  });

  return NextResponse.json({ ok: true, message: "Accès personnel activé." });
}
