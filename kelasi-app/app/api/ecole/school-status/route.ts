import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  schoolId: z.string().min(1),
  status: z.enum(["ACTIVE", "SUSPENDED"]),
});

export async function POST(request: Request) {
  const session = await requireRole(["SUPERADMIN"]);
  if (!session) return NextResponse.json({ error: "Accès superadministrateur requis." }, { status: 403 });
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "Requête JSON invalide." }, { status: 400 });
  }
  const body = schema.safeParse(input);
  if (!body.success) return NextResponse.json({ error: "Requête invalide." }, { status: 400 });

  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.school_id', ${body.data.schoolId}, true)`;
    await tx.$executeRaw`SELECT set_config('app.role', ${session.role}, true)`;
    await tx.school.update({ where: { id: body.data.schoolId }, data: { status: body.data.status } });
    await tx.auditLog.create({
      data: {
        actorId: session.id,
        schoolId: body.data.schoolId,
        action: body.data.status === "ACTIVE" ? "SCHOOL_ACTIVATED" : "SCHOOL_SUSPENDED",
        details: { status: body.data.status },
      },
    });
  });
  return NextResponse.json({ ok: true });
}
