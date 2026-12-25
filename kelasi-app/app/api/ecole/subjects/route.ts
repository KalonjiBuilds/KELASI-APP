import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  name: z.string().trim().min(2).max(80),
  maxPoints: z.number().gt(0).max(10000),
}).strict();

export async function GET() {
  const session = await requireRole(["SCHOOL_ADMIN", "DIRECTION"]);
  if (!session?.schoolId) return NextResponse.json({ error: "Accès réservé à la direction de l’école." }, { status: 403 });
  const subjects = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.school_id', ${session.schoolId!}, true)`;
    return tx.subject.findMany({
      where: { schoolId: session.schoolId! },
      orderBy: { name: "asc" },
      select: { id: true, name: true, maxPoints: true },
    });
  });
  return NextResponse.json({ subjects: subjects.map((subject) => ({ ...subject, maxPoints: Number(subject.maxPoints) })) });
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: "Cours ou maximum de points invalide." }, { status: 400 });

  const schoolId = session.schoolId;
  try {
    const subject = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.school_id', ${schoolId}, true)`;
      await tx.$executeRaw`SELECT set_config('app.role', ${session.role}, true)`;
      const duplicate = await tx.subject.findFirst({
        where: { schoolId, name: { equals: parsed.data.name, mode: "insensitive" } },
        select: { id: true },
      });
      if (duplicate) throw new Error("SUBJECT_EXISTS");
      const created = await tx.subject.create({
        data: { schoolId, name: parsed.data.name, maxPoints: new Prisma.Decimal(parsed.data.maxPoints.toFixed(2)) },
        select: { id: true, name: true, maxPoints: true },
      });
      await tx.auditLog.create({
        data: { schoolId, actorId: session.id, action: "SUBJECT_CREATED", details: { name: created.name, maxPoints: Number(created.maxPoints) } },
      });
      return created;
    });
    return NextResponse.json({ subject: { ...subject, maxPoints: Number(subject.maxPoints) } }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "SUBJECT_EXISTS") {
      return NextResponse.json({ error: "Un cours porte déjà ce nom dans l’école." }, { status: 409 });
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "Un cours porte déjà ce nom dans l’école." }, { status: 409 });
    }
    throw error;
  }
}
