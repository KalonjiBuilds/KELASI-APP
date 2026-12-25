import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { hashPassword, requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isHexColor } from "@/lib/branding";

const nullableText = (maximum: number) =>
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
  code: z.string().trim().min(2).max(24).regex(/^[a-z0-9-]+$/i).transform((value) => value.toUpperCase()),
  adminFullName: z.string().trim().min(3).max(120),
  adminEmail: z.email().transform((value) => value.toLowerCase()),
  adminPassword: z.string().min(12).max(128),
  logoUrl: optionalHttpUrl.transform((value) => value || null),
  motto: nullableText(160),
  address: nullableText(240),
  contactEmail: optionalEmail.transform((value) => value ?? null),
  contactPhone: nullableText(40),
  primaryColor: z.string().refine(isHexColor, "Couleur principale invalide."),
  secondaryColor: z.string().refine(isHexColor, "Couleur secondaire invalide."),
});

export async function POST(request: Request) {
  const session = await requireRole(["SUPERADMIN"]);
  if (!session) {
    return NextResponse.json({ error: "Accès superadministrateur requis." }, { status: 403 });
  }

  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "Requête JSON invalide." }, { status: 400 });
  }
  const body = schema.safeParse(input);
  if (!body.success) {
    return NextResponse.json({ error: "Vérifiez les informations de l’école et du premier compte." }, { status: 400 });
  }

  const schoolAdminRole = await prisma.role.findUniqueOrThrow({ where: { name: "SCHOOL_ADMIN" } });
  const passwordHash = await hashPassword(body.data.adminPassword);
  try {
    const school = await prisma.$transaction(async (tx) => {
      const createdSchool = await tx.school.create({
        data: {
          name: body.data.name,
          code: body.data.code,
          logoUrl: body.data.logoUrl,
          motto: body.data.motto,
          address: body.data.address,
          contactEmail: body.data.contactEmail,
          contactPhone: body.data.contactPhone,
          primaryColor: body.data.primaryColor.toLowerCase(),
          secondaryColor: body.data.secondaryColor.toLowerCase(),
        },
      });
      await tx.$executeRaw`SELECT set_config('app.school_id', ${createdSchool.id}, true)`;
      await tx.$executeRaw`SELECT set_config('app.role', ${session.role}, true)`;
      await tx.user.create({
        data: {
          schoolId: createdSchool.id,
          email: body.data.adminEmail,
          fullName: body.data.adminFullName,
          passwordHash,
          roleId: schoolAdminRole.id,
        },
      });
      await tx.auditLog.create({
        data: {
          schoolId: createdSchool.id,
          actorId: session.id,
          action: "SCHOOL_CREATED",
          details: { code: createdSchool.code, firstAdmin: body.data.adminEmail },
        },
      });
      return createdSchool;
    });

    return NextResponse.json({ id: school.id }, { status: 201 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "Ce code d’école ou cette adresse e-mail existe déjà." }, { status: 409 });
    }
    throw error;
  }
}
