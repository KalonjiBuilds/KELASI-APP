import AppShell from "@/components/AppShell";
import AnnouncementManager from "@/components/AnnouncementManager";
import { getSession } from "@/lib/auth";
import { homePathForRole } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";

export const instant = false;

export default async function SchoolAnnouncementsPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!["SCHOOL_ADMIN", "DIRECTION"].includes(session.role)) redirect(homePathForRole(session.role));
  if (!session.schoolId) redirect(homePathForRole(session.role));
  const initialAnnouncements = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.school_id', ${session.schoolId!}, true)`;
    const announcements = await tx.announcement.findMany({
      where: { schoolId: session.schoolId! },
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      take: 100,
      select: { id: true, title: true, body: true, publishedAt: true, createdAt: true },
    });
    return announcements.map((announcement) => ({
      ...announcement,
      publishedAt: announcement.publishedAt?.toISOString() ?? null,
      createdAt: announcement.createdAt.toISOString(),
    }));
  });
  return (
    <AppShell>
      <div className="mx-auto max-w-[1180px] px-4 py-7 sm:px-7">
        <nav className="mb-5 text-xs text-slate-400">Établissement <span className="mx-2">/</span> <span className="text-slate-600">Annonces</span></nav>
        <h1 className="font-display text-[32px] text-slate-900">Annonces aux familles</h1>
        <p className="mt-2 text-sm text-slate-500">Seules les annonces publiées sont visibles dans l’espace Famille.</p>
        <AnnouncementManager initialAnnouncements={initialAnnouncements} />
      </div>
    </AppShell>
  );
}
