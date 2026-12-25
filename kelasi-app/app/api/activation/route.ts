import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession, hashActivationCode, hashPassword } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const activationSchema = z.object({
  code: z.string().trim().min(6).max(12),
  email: z.email(),
  password: z.string().min(8).max(128),
}).strict();

export async function POST(request: Request) {
  const session = await getSession();
  if (!session || session.role !== "PARENT") return NextResponse.json({ error: "Connexion tuteur requise." }, { status: 401 });
  if (!session.schoolId) return NextResponse.json({ error: "École du compte tuteur introuvable." }, { status: 403 });
  const schoolId = session.schoolId;

  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "Requête JSON invalide." }, { status: 400 });
  }
  const parsed = activationSchema.safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: "Informations de compte invalides." }, { status: 400 });

  try {
    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.school_id', ${schoolId}, true)`;
      await tx.$executeRaw`SELECT set_config('app.role', ${session.role}, true)`;

      const codeHash = hashActivationCode(parsed.data.code.toUpperCase());
      const candidates = await tx.$queryRaw<Array<{ id: string; studentId: string }>>`
        SELECT "id", "studentId"
        FROM "ActivationCode"
        WHERE "schoolId" = ${schoolId}
          AND "codeHash" = ${codeHash}
          AND "usedAt" IS NULL
          AND "revokedAt" IS NULL
          AND "expiresAt" > NOW()
      `;
      const candidate = candidates[0];
      if (!candidate) throw new Error("INVALID_ACTIVATION_CODE");

      const lockedStudents = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id"
        FROM "Student"
        WHERE "id" = ${candidate.studentId}
          AND "schoolId" = ${schoolId}
        FOR UPDATE
      `;
      if (!lockedStudents.length) throw new Error("STUDENT_UNAVAILABLE");

      const matchingCodes = await tx.$queryRaw<Array<{ id: string; studentId: string }>>`
        SELECT "id", "studentId"
        FROM "ActivationCode"
        WHERE "id" = ${candidate.id}
          AND "schoolId" = ${schoolId}
          AND "usedAt" IS NULL
          AND "revokedAt" IS NULL
          AND "expiresAt" > NOW()
        FOR UPDATE
      `;
      const activation = matchingCodes[0];
      if (!activation) throw new Error("INVALID_ACTIVATION_CODE");

      const student = await tx.student.findFirst({
        where: { id: activation.studentId, schoolId, active: true },
        select: { id: true, userId: true, enrollment: true, firstName: true, lastName: true },
      });
      if (!student) throw new Error("STUDENT_UNAVAILABLE");
      if (student.userId) throw new Error("STUDENT_ACCESS_EXISTS");

      const email = parsed.data.email.trim().toLowerCase();
      const existingUser = await tx.user.findUnique({
        where: { email },
        select: { id: true },
      });
      if (existingUser) throw new Error("EMAIL_ALREADY_USED");

      const role = await tx.role.findUniqueOrThrow({ where: { name: "STUDENT" } });
      const passwordHash = await hashPassword(parsed.data.password);
      const user = await tx.user.create({
        data: {
          schoolId,
          fullName: `${student.firstName} ${student.lastName}`,
          email,
          passwordHash,
          roleId: role.id,
        },
      });
      await tx.student.update({
        where: { id: student.id },
        data: { userId: user.id },
      });
      await tx.guardianStudent.upsert({
        where: { guardianId_studentId: { guardianId: session.id, studentId: student.id } },
        create: { schoolId, guardianId: session.id, studentId: student.id },
        update: {},
      });
      await tx.activationCode.update({
        where: { id: activation.id },
        data: { usedAt: new Date() },
      });
      await tx.auditLog.create({
        data: {
          schoolId,
          actorId: session.id,
          action: "STUDENT_ACCESS_ACTIVATED",
          details: { enrollment: student.enrollment },
        },
      });
    });
    return NextResponse.json({ message: "Accès élève activé." }, { status: 201 });
  } catch (error) {
    if (error instanceof Error) {
      const responses = {
        INVALID_ACTIVATION_CODE: ["Code invalide, expiré ou déjà utilisé.", 400],
        STUDENT_UNAVAILABLE: ["Élève introuvable ou inactif.", 404],
        STUDENT_ACCESS_EXISTS: ["Un accès personnel existe déjà pour cet élève.", 409],
        EMAIL_ALREADY_USED: ["Cette adresse e-mail est déjà utilisée.", 409],
      } as const;
      if (error.message in responses) {
        const [message, status] = responses[error.message as keyof typeof responses];
        return NextResponse.json({ error: message }, { status });
      }
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "Cette adresse e-mail ou cet accès est déjà utilisé." }, { status: 409 });
    }
    throw error;
  }
}
