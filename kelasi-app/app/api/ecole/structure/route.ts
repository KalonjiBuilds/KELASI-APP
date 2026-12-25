import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  enabledCycleIds: z.array(z.string().min(1)).min(1).max(20),
  enabledPromotionIds: z.array(z.string().min(1)).min(1).max(100),
  enabledSectionIds: z.array(z.string().min(1)).max(100),
  enabledOptionIds: z.array(z.string().min(1)).max(500),
  schoolYear: z.object({
    name: z.string().trim().min(4).max(20),
    startDate: z.iso.date(),
    endDate: z.iso.date(),
  }),
}).strict();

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
  if (!parsed.success) return NextResponse.json({ error: "Configuration scolaire invalide." }, { status: 400 });

  const data = parsed.data;
  if (new Date(data.schoolYear.endDate) <= new Date(data.schoolYear.startDate)) {
    return NextResponse.json({ error: "La fin de l’année scolaire doit suivre son début." }, { status: 400 });
  }
  if (new Set(data.enabledCycleIds).size !== data.enabledCycleIds.length
    || new Set(data.enabledPromotionIds).size !== data.enabledPromotionIds.length
    || new Set(data.enabledSectionIds).size !== data.enabledSectionIds.length
    || new Set(data.enabledOptionIds).size !== data.enabledOptionIds.length) {
    return NextResponse.json({ error: "La configuration contient des choix en double." }, { status: 400 });
  }

  const schoolId = session.schoolId;
  try {
    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.school_id', ${schoolId}, true)`;
      await tx.$executeRaw`SELECT set_config('app.role', ${session.role}, true)`;

      const [cycles, promotions, sections, options] = await Promise.all([
        tx.cycle.findMany({ where: { id: { in: data.enabledCycleIds } }, select: { id: true } }),
        tx.promotion.findMany({ where: { id: { in: data.enabledPromotionIds } }, select: { id: true, cycleId: true } }),
        tx.section.findMany({ where: { id: { in: data.enabledSectionIds }, active: true }, select: { id: true } }),
        tx.option.findMany({ where: { id: { in: data.enabledOptionIds }, active: true }, select: { id: true, sectionId: true } }),
      ]);
      if (cycles.length !== data.enabledCycleIds.length
        || promotions.length !== data.enabledPromotionIds.length
        || sections.length !== data.enabledSectionIds.length
        || options.length !== data.enabledOptionIds.length
        || promotions.some((promotion) => !data.enabledCycleIds.includes(promotion.cycleId))
        || options.some((option) => !data.enabledSectionIds.includes(option.sectionId))) {
        throw new Error("INVALID_STRUCTURE_SELECTION");
      }

      await tx.schoolCycle.deleteMany({ where: { schoolId } });
      await tx.schoolPromotion.deleteMany({ where: { schoolId } });
      await tx.schoolSection.deleteMany({ where: { schoolId } });
      await tx.schoolOption.deleteMany({ where: { schoolId } });
      await tx.schoolCycle.createMany({ data: cycles.map(({ id }) => ({ schoolId, cycleId: id })) });
      await tx.schoolPromotion.createMany({ data: promotions.map(({ id }) => ({ schoolId, promotionId: id })) });
      if (sections.length) await tx.schoolSection.createMany({ data: sections.map(({ id }) => ({ schoolId, sectionId: id })) });
      if (options.length) await tx.schoolOption.createMany({ data: options.map(({ id }) => ({ schoolId, optionId: id })) });

      const year = await tx.schoolYear.findUnique({
        where: { schoolId_name: { schoolId, name: data.schoolYear.name } },
      });
      await tx.schoolYear.updateMany({ where: { schoolId, active: true }, data: { active: false } });
      if (year) {
        await tx.schoolYear.update({
          where: { id: year.id },
          data: {
            startDate: new Date(`${data.schoolYear.startDate}T00:00:00.000Z`),
            endDate: new Date(`${data.schoolYear.endDate}T00:00:00.000Z`),
            active: true,
          },
        });
      } else {
        await tx.schoolYear.create({
          data: {
            schoolId,
            name: data.schoolYear.name,
            startDate: new Date(`${data.schoolYear.startDate}T00:00:00.000Z`),
            endDate: new Date(`${data.schoolYear.endDate}T00:00:00.000Z`),
            active: true,
          },
        });
      }
      await tx.auditLog.create({
        data: {
          schoolId,
          actorId: session.id,
          action: "SCHOOL_STRUCTURE_CONFIGURED",
          details: {
            cycles: cycles.length,
            promotions: promotions.length,
            sections: sections.length,
            options: options.length,
            schoolYear: data.schoolYear.name,
          },
        },
      });
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "Cette année scolaire existe déjà avec une autre configuration." }, { status: 409 });
    }
    if (error instanceof Error && error.message === "INVALID_STRUCTURE_SELECTION") {
      return NextResponse.json({ error: "Choisissez des cycles, promotions, sections et options compatibles." }, { status: 400 });
    }
    throw error;
  }
}
