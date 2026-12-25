import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  email: z.email(),
  fullName: z.string().trim().min(3).max(120),
  password: z.string().min(8),
  role: z.enum(["DIRECTION", "ACCOUNTANT", "TEACHER", "SUPERVISOR"]),
});

export async function POST(request: Request) {
  const session = await requireRole(["SCHOOL_ADMIN", "DIRECTION"]);
  if (!session?.schoolId) return NextResponse.json({ error: "Accès école requis." }, { status: 403 });
  const body = schema.safeParse(await request.json());
  if (!body.success) return NextResponse.json({ error: "Informations du sous-compte invalides." }, { status: 400 });

  const role = await prisma.role.findUniqueOrThrow({ where: { name: body.data.role } });
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.school_id', ${session.schoolId!}, true)`;
    await tx.user.create({
      data: {
        schoolId: session.schoolId!,
        email: body.data.email.toLowerCase(),
        fullName: body.data.fullName,
        passwordHash: await bcrypt.hash(body.data.password, 12),
        roleId: role.id,
      },
    });
    await tx.auditLog.create({
      data: {
        schoolId: session.schoolId!,
        actorId: session.id,
        action: "SUBACCOUNT_CREATED",
        details: { email: body.data.email, role: body.data.role },
      },
    });
  });
  return NextResponse.json({ ok: true });
}
