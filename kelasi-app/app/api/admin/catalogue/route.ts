import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const nameSchema = z.string().trim().min(2).max(120);
const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("create-section"), name: nameSchema }),
  z.object({ action: z.literal("rename-section"), id: z.string().min(1), name: nameSchema }),
  z.object({ action: z.literal("toggle-section"), id: z.string().min(1), active: z.boolean() }),
  z.object({ action: z.literal("create-option"), sectionId: z.string().min(1), name: nameSchema }),
  z.object({ action: z.literal("rename-option"), id: z.string().min(1), name: nameSchema }),
  z.object({ action: z.literal("toggle-option"), id: z.string().min(1), active: z.boolean() }),
]);

function catalogCode(name: string) {
  return name.normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
}

export async function POST(request: Request) {
  const session = await requireRole(["SUPERADMIN"]);
  if (!session) return NextResponse.json({ error: "Accès superadministrateur requis." }, { status: 403 });

  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "Requête JSON invalide." }, { status: 400 });
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: "Modification du catalogue invalide." }, { status: 400 });

  const code = "name" in parsed.data ? catalogCode(parsed.data.name) : "";
  if ((parsed.data.action === "create-section" || parsed.data.action === "create-option") && !code) {
    return NextResponse.json({ error: "Le nom doit contenir des lettres ou des chiffres." }, { status: 400 });
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.role', ${session.role}, true)`;
      let details: Record<string, string | boolean> = { action: parsed.data.action };
      switch (parsed.data.action) {
        case "create-section": {
          const maximum = await tx.section.aggregate({ _max: { sortOrder: true } });
          const section = await tx.section.create({
            data: { code, name: parsed.data.name, sortOrder: (maximum._max.sortOrder ?? 0) + 1 },
          });
          details = { action: parsed.data.action, code: section.code };
          break;
        }
        case "rename-section":
          await tx.section.update({ where: { id: parsed.data.id }, data: { name: parsed.data.name } });
          details = { action: parsed.data.action, id: parsed.data.id };
          break;
        case "toggle-section":
          await tx.section.update({ where: { id: parsed.data.id }, data: { active: parsed.data.active } });
          details = { action: parsed.data.action, id: parsed.data.id, active: parsed.data.active };
          break;
        case "create-option": {
          const section = await tx.section.findUnique({ where: { id: parsed.data.sectionId } });
          if (!section) throw new Error("SECTION_NOT_FOUND");
          const maximum = await tx.option.aggregate({ where: { sectionId: section.id }, _max: { sortOrder: true } });
          const option = await tx.option.create({
            data: {
              sectionId: section.id,
              code,
              name: parsed.data.name,
              sortOrder: (maximum._max.sortOrder ?? 0) + 1,
            },
          });
          details = { action: parsed.data.action, code: option.code };
          break;
        }
        case "rename-option":
          await tx.option.update({ where: { id: parsed.data.id }, data: { name: parsed.data.name } });
          details = { action: parsed.data.action, id: parsed.data.id };
          break;
        case "toggle-option":
          await tx.option.update({ where: { id: parsed.data.id }, data: { active: parsed.data.active } });
          details = { action: parsed.data.action, id: parsed.data.id, active: parsed.data.active };
          break;
      }
      await tx.auditLog.create({
        data: {
          actorId: session.id,
          action: "SCHOOL_CATALOG_UPDATED",
          details,
        },
      });
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") return NextResponse.json({ error: "Un élément portant ce nom ou ce code existe déjà." }, { status: 409 });
      if (error.code === "P2025") return NextResponse.json({ error: "Élément du catalogue introuvable." }, { status: 404 });
    }
    if (error instanceof Error && error.message === "SECTION_NOT_FOUND") {
      return NextResponse.json({ error: "Section introuvable." }, { status: 404 });
    }
    throw error;
  }
}
