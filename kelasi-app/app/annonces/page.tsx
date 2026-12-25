import AppShell from "@/components/AppShell";
import { getSession } from "@/lib/auth";
import { homePathForRole } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";

export const instant = false;

export default async function AnnouncementsPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!["PARENT", "STUDENT"].includes(session.role) || !session.schoolId) redirect(homePathForRole(session.role));
  const announcements = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.school_id', ${session.schoolId!}, true)`;
    return tx.announcement.findMany({
      where: { schoolId: session.schoolId!, publishedAt: { not: null } },
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      take: 50,
      select: { id: true, title: true, body: true, publishedAt: true },
    });
  });

  return (
    <AppShell>
      <div className="mx-auto max-w-[900px] px-4 py-7 sm:px-7">
        <nav className="mb-5 text-xs text-slate-400">Famille <span className="mx-2">/</span> <span className="text-slate-600">Annonces</span></nav>
        <h1 className="font-display text-[32px] text-slate-900">Annonces de l’école</h1>
        <p className="mt-2 text-sm text-slate-500">Informations publiées par votre établissement.</p>
        <section className="mt-7 space-y-4">
          {announcements.length ? announcements.map((announcement) => (
            <article key={announcement.id} className="rounded-lg border border-slate-200 bg-white p-5 card-shadow">
              <time className="text-xs font-semibold text-[var(--brand-primary)]">{announcement.publishedAt?.toLocaleDateString("fr-FR")}</time>
              <h2 className="mt-2 font-display text-xl text-slate-900">{announcement.title}</h2>
              <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-slate-600">{announcement.body}</p>
              <p className="mt-5 border-t border-slate-100 pt-3 text-[11px] text-slate-400">Propulsé par Kelasi</p>
            </article>
          )) : <div className="rounded-lg border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 card-shadow">Aucune annonce publiée pour le moment.</div>}
        </section>
      </div>
    </AppShell>
  );
}
