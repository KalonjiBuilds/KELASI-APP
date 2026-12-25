import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const actionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("CREATE"),
    title: z.string().trim().min(3).max(160),
    body: z.string().trim().min(3).max(5000),
  }).strict(),
  z.object({
    action: z.enum(["PUBLISH", "UNPUBLISH"]),
    announcementId: z.string().min(1),
  }).strict(),
]);

export async function GET() {
  const session = await requireRole(["SCHOOL_ADMIN", "DIRECTION"]);
  if (!session?.schoolId) return NextResponse.json({ error: "Accès réservé à la direction de l’école." }, { status: 403 });
  const announcements = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.school_id', ${session.schoolId!}, true)`;
    return tx.announcement.findMany({
      where: { schoolId: session.schoolId! },
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      take: 100,
      select: { id: true, title: true, body: true, publishedAt: true, createdAt: true },
    });
  });
  return NextResponse.json({ announcements });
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
  const parsed = actionSchema.safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: "Annonce invalide." }, { status: 400 });

  const schoolId = session.schoolId;
  const outcome = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.school_id', ${schoolId}, true)`;
    await tx.$executeRaw`SELECT set_config('app.role', ${session.role}, true)`;
    if (parsed.data.action === "CREATE") {
      const announcement = await tx.announcement.create({
        data: {
          schoolId,
          title: parsed.data.title,
          body: parsed.data.body,
          authorId: session.id,
        },
        select: { id: true, title: true, body: true, publishedAt: true, createdAt: true },
      });
      await tx.auditLog.create({
        data: { schoolId, actorId: session.id, action: "ANNOUNCEMENT_CREATED", details: { announcementId: announcement.id } },
      });
      return { announcement };
    }

    const { action, announcementId } = parsed.data;
    const publishedAt = action === "PUBLISH" ? new Date() : null;
    const result = await tx.announcement.updateMany({
      where: {
        id: announcementId,
        schoolId,
        ...(action === "PUBLISH" ? { publishedAt: null } : { publishedAt: { not: null } }),
      },
      data: { publishedAt },
    });
    if (result.count !== 1) throw new Error("ANNOUNCEMENT_STATE_CONFLICT");
    await tx.auditLog.create({
      data: {
        schoolId,
        actorId: session.id,
        action: action === "PUBLISH" ? "ANNOUNCEMENT_PUBLISHED" : "ANNOUNCEMENT_UNPUBLISHED",
        details: { announcementId },
      },
    });
    return { action, announcementId, publishedAt };
  }).catch((error: unknown) => {
    if (error instanceof Error && error.message === "ANNOUNCEMENT_STATE_CONFLICT") return null;
    throw error;
  });
  if (!outcome) return NextResponse.json({ error: "Cette annonce n’existe pas ou son état a changé. Actualisez la liste." }, { status: 409 });
  return NextResponse.json(outcome, { status: "announcement" in outcome ? 201 : 200 });
}
