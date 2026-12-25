import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  studentId: z.string().min(1),
  type: z.enum(["ADMITTED", "POSTPONED", "EXCLUDED", "SANCTION"]),
  reason: z.string().trim().min(3).max(500),
  decidedAt: z.string().datetime(),
});

export async function POST(request: Request) {
  const session = await requireRole(["SCHOOL_ADMIN", "DIRECTION"]);
  if (!session?.schoolId) return NextResponse.json({ error: "Accès réservé à une école." }, { status: 403 });
  const body = schema.safeParse(await request.json());
  if (!body.success) return NextResponse.json({ error: "Décision invalide." }, { status: 400 });

  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.school_id', ${session.schoolId!}, true)`;
    await tx.decision.create({
      data: {
        schoolId: session.schoolId!,
        studentId: body.data.studentId,
        type: body.data.type,
        reason: body.data.reason,
        decidedAt: new Date(body.data.decidedAt),
        authorId: session.id,
      },
    });
  });
  return NextResponse.json({ ok: true });
}
