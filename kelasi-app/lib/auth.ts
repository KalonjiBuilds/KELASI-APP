import bcrypt from "bcryptjs";
import { createHmac, randomBytes } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { prisma } from "./prisma";

export type SessionUser = {
  id: string;
  schoolId: string | null;
  role: string;
  fullName: string;
};

function secret() {
  return new TextEncoder().encode(
    process.env.APP_SESSION_SECRET ?? "kelasi-local-secret-change-before-production",
  );
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 12);
}

export function hashActivationCode(code: string) {
  return createHmac("sha256", process.env.APP_SESSION_SECRET ?? "kelasi-local-secret").update(code).digest("hex");
}

export function generateActivationCode() {
  return randomBytes(5).toString("hex").toUpperCase();
}

export async function createSession(user: SessionUser) {
  const token = await new SignJWT({ ...user })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("8h")
    .sign(secret());
  const cookieStore = await cookies();
  cookieStore.set("kelasi_session", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 8,
  });
}

export async function getSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get("kelasi_session")?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    return payload as unknown as SessionUser;
  } catch {
    return null;
  }
}

export async function requireRole(allowed: string[]) {
  const session = await getSession();
  if (!session || !allowed.includes(session.role)) return null;
  await prisma.$executeRaw`SELECT set_config('app.school_id', ${session.schoolId ?? ""}, true)`;
  return session;
}
