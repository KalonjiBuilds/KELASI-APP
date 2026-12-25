import { NextResponse } from "next/server";
import { z } from "zod";
import {
  clearTwoFactorChallenge,
  createSession,
  getTwoFactorChallenge,
} from "@/lib/auth";
import { decryptTwoFactorSecret, encryptTwoFactorSecret } from "@/lib/two-factor-secret";
import { verifyTotp } from "@/lib/totp";
import { homePathForRole } from "@/lib/roles";
import { prisma } from "@/lib/prisma";

const schema = z.object({ code: z.string().regex(/^\d{6}$/) });

export async function POST(request: Request) {
  const challenge = await getTwoFactorChallenge();
  if (!challenge) {
    return NextResponse.json({ error: "Connexion expirée. Recommencez." }, { status: 401 });
  }

  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "Requête JSON invalide." }, { status: 400 });
  }
  const body = schema.safeParse(input);
  if (!body.success) {
    return NextResponse.json({ error: "Saisissez un code à 6 chiffres." }, { status: 400 });
  }

  const user = await prisma.user.findUnique({
    where: { id: challenge.userId },
    include: { role: true },
  });
  if (!user || !user.active || user.role.name !== "SUPERADMIN") {
    await clearTwoFactorChallenge();
    return NextResponse.json({ error: "Connexion invalide." }, { status: 401 });
  }

  const isSetup = challenge.mode === "setup";
  if (isSetup && user.twoFactorSecret) {
    await clearTwoFactorChallenge();
    return NextResponse.json({ error: "La configuration a changé. Reconnectez-vous." }, { status: 409 });
  }
  if (!isSetup && (!user.twoFactorEnabled || !user.twoFactorSecret)) {
    await clearTwoFactorChallenge();
    return NextResponse.json({ error: "Double authentification indisponible. Reconnectez-vous." }, { status: 401 });
  }

  const secret = isSetup
    ? challenge.secret
    : decryptTwoFactorSecret(user.twoFactorSecret!);
  if (!secret) {
    await clearTwoFactorChallenge();
    return NextResponse.json({ error: "Configuration à deux facteurs invalide." }, { status: 401 });
  }
  const lastCounter = user.twoFactorLastCounter === null
    ? -1
    : Number(user.twoFactorLastCounter);
  const counter = verifyTotp(secret, body.data.code, Date.now(), lastCounter);
  if (counter === null) {
    return NextResponse.json({ error: "Code invalide ou déjà utilisé." }, { status: 401 });
  }

  const updated = await prisma.user.updateMany({
    where: {
      id: user.id,
      twoFactorSecret: isSetup ? null : user.twoFactorSecret,
      twoFactorLastCounter: user.twoFactorLastCounter,
    },
    data: {
      ...(isSetup
        ? { twoFactorSecret: encryptTwoFactorSecret(secret), twoFactorEnabled: true }
        : {}),
      twoFactorLastCounter: BigInt(counter),
    },
  });
  if (updated.count !== 1) {
    return NextResponse.json({ error: "Code invalide ou déjà utilisé." }, { status: 401 });
  }

  await createSession({
    id: user.id,
    schoolId: user.schoolId,
    role: user.role.name,
    fullName: user.fullName,
  });
  await clearTwoFactorChallenge();
  return NextResponse.json({ destination: homePathForRole(user.role.name) });
}
