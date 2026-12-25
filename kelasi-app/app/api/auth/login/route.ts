import { NextResponse } from "next/server";
import { z } from "zod";
import { createSession, createTwoFactorChallenge, verifyPassword } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { homePathForRole } from "@/lib/roles";
import { generateTotpSecret, totpUri } from "@/lib/totp";

const schema = z.object({
  email: z.email(),
  password: z.string().min(6),
});

export async function POST(request: Request) {
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "Requête JSON invalide." }, { status: 400 });
  }
  const body = schema.safeParse(input);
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
    two_factor_enabled: boolean;
    two_factor_secret: string | null;
  }>>`
    SELECT * FROM app.authenticate_user(${body.data.email.toLowerCase()})
  `;
  const user = users[0];
  if (!user || !user.active || !(await verifyPassword(body.data.password, user.password_hash))) {
    return NextResponse.json({ error: "Adresse e-mail ou mot de passe incorrect." }, { status: 401 });
  }

  if (user.role_name === "SUPERADMIN") {
    const setupRequired = !user.two_factor_enabled || !user.two_factor_secret;
    const setupSecret = setupRequired ? generateTotpSecret() : undefined;
    await createTwoFactorChallenge({
      userId: user.id,
      mode: setupRequired ? "setup" : "verify",
      ...(setupSecret ? { secret: setupSecret } : {}),
    });
    return NextResponse.json({
      twoFactorRequired: true,
      setupRequired,
      ...(setupSecret ? { otpauthUri: totpUri(setupSecret, user.email) } : {}),
    });
  }

  await createSession({
    id: user.id,
    schoolId: user.school_id,
    role: user.role_name,
    fullName: user.full_name,
  });

  return NextResponse.json({
    role: user.role_name,
    destination: homePathForRole(user.role_name),
  });
}
