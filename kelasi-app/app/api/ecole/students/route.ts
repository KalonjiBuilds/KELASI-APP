import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  firstName: z.string().trim().min(2).max(60),
  lastName: z.string().trim().min(2).max(60),
  enrollment: z.string().trim().min(3).max(30),
});

export async function POST(request: Request) {
  const session = await requireRole(["SCHOOL_ADMIN", "DIRECTION"]);
  if (!session?.schoolId) {
    return NextResponse.json({ error: "Accès réservé à une école." }, { status: 403 });
  }
  const body = schema.safeParse(await request.json());
  if (!body.success) {
    return NextResponse.json({ error: "Informations de l’élève invalides." }, { status: 400 });
  }

  try {
    const student = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.school_id', ${session.schoolId!}, true)`;
      return tx.student.create({
        data: {
          schoolId: session.schoolId!,
          firstName: body.data.firstName,
          lastName: body.data.lastName,
          enrollment: body.data.enrollment,
        },
      });
    });
    return NextResponse.json({ id: student.id });
  } catch {
    return NextResponse.json({ error: "Ce matricule existe déjà ou la création a échoué." }, { status: 409 });
  }
}
