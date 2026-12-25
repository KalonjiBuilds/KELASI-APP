import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { classDisplayName } from "@/lib/student-csv";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  promotionId: z.string().min(1),
  optionId: z.string().min(1).optional().nullable(),
  subdivision: z.string().trim().max(20).optional().nullable(),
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
  if (!parsed.success) return NextResponse.json({ error: "Informations de classe invalides." }, { status: 400 });

  const schoolId = session.schoolId;
  const subdivision = parsed.data.subdivision || null;
  try {
    const schoolClass = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.school_id', ${schoolId}, true)`;
      await tx.$executeRaw`SELECT set_config('app.role', ${session.role}, true)`;
      const year = await tx.schoolYear.findFirst({ where: { schoolId, active: true } });
      const promotion = await tx.promotion.findUnique({
        where: { id: parsed.data.promotionId },
        include: { cycle: true },
      });
      if (!year || !promotion) throw new Error("PROMOTION_UNAVAILABLE");
      const [schoolPromotion, schoolCycle] = await Promise.all([
        tx.schoolPromotion.findUnique({ where: { schoolId_promotionId: { schoolId, promotionId: promotion.id } } }),
        tx.schoolCycle.findUnique({ where: { schoolId_cycleId: { schoolId, cycleId: promotion.cycleId } } }),
      ]);
      if (!schoolPromotion || !schoolCycle) throw new Error("PROMOTION_UNAVAILABLE");

      let option: { id: string; name: string; section: { name: string } } | null = null;
      if (promotion.cycle.code === "HUMANITES") {
        if (!parsed.data.optionId) throw new Error("OPTION_REQUIRED");
        const enabledOption = await tx.schoolOption.findUnique({
          where: { schoolId_optionId: { schoolId, optionId: parsed.data.optionId } },
          include: { option: { include: { section: true } } },
        });
        if (!enabledOption?.option.active || !enabledOption.option.section.active) throw new Error("OPTION_UNAVAILABLE");
        const enabledSection = await tx.schoolSection.findUnique({
          where: { schoolId_sectionId: { schoolId, sectionId: enabledOption.option.sectionId } },
        });
        if (!enabledSection) throw new Error("OPTION_UNAVAILABLE");
        option = enabledOption.option;
      } else if (parsed.data.optionId) {
        throw new Error("OPTION_NOT_ALLOWED");
      }

      const name = classDisplayName(promotion.name, option?.name ?? null, subdivision);
      const created = await tx.schoolClass.create({
        data: {
          schoolId,
          schoolYearId: year.id,
          name,
          section: option?.section.name ?? null,
          promotionId: promotion.id,
          optionId: option?.id ?? null,
          subdivision,
        },
        include: { promotion: { include: { cycle: true } }, option: { include: { section: true } } },
      });
      await tx.auditLog.create({
        data: {
          schoolId,
          actorId: session.id,
          action: "SCHOOL_CLASS_CREATED",
          details: { className: created.name, schoolYear: year.name },
        },
      });
      return created;
    });
    return NextResponse.json({ schoolClass }, { status: 201 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "Cette classe existe déjà pour l’année scolaire active." }, { status: 409 });
    }
    if (error instanceof Error) {
      const messages: Record<string, string> = {
        PROMOTION_UNAVAILABLE: "Cette promotion n’est pas activée par l’école ou aucune année scolaire n’est active.",
        OPTION_REQUIRED: "Une option doit être choisie pour les humanités.",
        OPTION_UNAVAILABLE: "Cette option ou sa section n’est pas activée par l’école.",
        OPTION_NOT_ALLOWED: "Une option n’est autorisée que pour les classes d’humanités.",
      };
      if (messages[error.message]) return NextResponse.json({ error: messages[error.message] }, { status: 400 });
    }
    throw error;
  }
}
