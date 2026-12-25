import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { isHexColor } from "@/lib/branding";
import { prisma } from "@/lib/prisma";

const optionalText = (maximum: number) =>
  z.string().trim().max(maximum).transform((value) => value || null);

const optionalEmail = z.preprocess(
  (value) => value === "" ? undefined : value,
  z.email().optional(),
);

const optionalHttpUrl = z.string()
  .trim()
  .max(2048)
  .refine((value) => {
    if (!value) return true;
    try {
      return ["https:", "http:"].includes(new URL(value).protocol);
    } catch {
      return false;
    }
  }, "Adresse de logo invalide.");

const schema = z.object({
  name: z.string().trim().min(2).max(120),
  logoUrl: optionalHttpUrl.transform((value) => value || null),
  motto: optionalText(160),
  address: optionalText(240),
  contactEmail: optionalEmail.transform((value) => value ?? null),
  contactPhone: optionalText(40),
  primaryColor: z.string().refine(isHexColor, "Couleur principale invalide."),
  secondaryColor: z.string().refine(isHexColor, "Couleur secondaire invalide."),
}).strict();

export async function POST(request: Request) {
  const session = await requireRole(["SCHOOL_ADMIN", "DIRECTION"]);
  if (!session?.schoolId) {
    return NextResponse.json({ error: "Accès réservé à la direction de l’école." }, { status: 403 });
  }
  const schoolId = session.schoolId;

  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "Requête JSON invalide." }, { status: 400 });
  }
  const body = schema.safeParse(input);
  if (!body.success) {
    return NextResponse.json({ error: "Vérifiez les informations du profil et les couleurs." }, { status: 400 });
  }

  const updated = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.school_id', ${schoolId}, true)`;
    await tx.$executeRaw`SELECT set_config('app.role', ${session.role}, true)`;
    const school = await tx.school.findUnique({ where: { id: schoolId } });
    if (!school) return false;
    await tx.school.update({
      where: { id: schoolId },
      data: {
        name: body.data.name,
        logoUrl: body.data.logoUrl,
        motto: body.data.motto,
        address: body.data.address,
        contactEmail: body.data.contactEmail,
        contactPhone: body.data.contactPhone,
        primaryColor: body.data.primaryColor.toLowerCase(),
        secondaryColor: body.data.secondaryColor.toLowerCase(),
      },
    });
    await tx.auditLog.create({
      data: {
        schoolId,
        actorId: session.id,
        action: "SCHOOL_PROFILE_UPDATED",
        details: { name: body.data.name },
      },
    });
    return true;
  });
  if (!updated) {
    return NextResponse.json({ error: "École introuvable." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
