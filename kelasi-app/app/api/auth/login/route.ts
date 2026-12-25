import { NextResponse } from "next/server";
import { z } from "zod";
import { createSession, verifyPassword } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  email: z.email(),
  password: z.string().min(6),
});

export async function POST(request: Request) {
  const body = schema.safeParse(await request.json());
  if (!body.success) {
    return NextResponse.json({ error: "Adresse e-mail ou mot de passe invalide." }, { status: 400 });
  }

  const users = await prisma.$queryRaw<Array<{
    id: string;
    school_id: string | null;
    email: string;
    password_hash: string;
    full_name: string;
    active: boolean;
    role_name: string;
  }>>`
    SELECT * FROM app.authenticate_user(${body.data.email.toLowerCase()})
  `;
  const user = users[0];
  if (!user || !user.active || !(await verifyPassword(body.data.password, user.password_hash))) {
    return NextResponse.json({ error: "Adresse e-mail ou mot de passe incorrect." }, { status: 401 });
  }

  await createSession({
    id: user.id,
    schoolId: user.school_id,
    role: user.role_name,
    fullName: user.full_name,
  });

  return NextResponse.json({
    role: user.role_name,
  });
}
