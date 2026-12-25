import AppShell from "@/components/AppShell";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { homePathForRole } from "@/lib/roles";
import AdminSchoolManager from "@/components/AdminSchoolManager";

export const instant = false;

export default async function SuperAdminPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== "SUPERADMIN") redirect(homePathForRole(session.role));

  const dashboard = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.role', ${session.role}, true)`;
    const [stats] = await tx.$queryRaw<Array<{
      school_count: bigint;
      active_school_count: bigint;
      suspended_school_count: bigint;
      student_count: bigint;
    }>>`SELECT * FROM app.global_statistics()`;
    const [schoolRows, auditRows, user] = await Promise.all([
      tx.school.findMany({ orderBy: { name: "asc" }, take: 50 }),
      tx.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 10 }),
      tx.user.findUnique({ where: { id: session.id }, select: { twoFactorEnabled: true, twoFactorSecret: true } }),
    ]);
    return {
      stats: {
        schools: Number(stats.school_count),
        activeSchools: Number(stats.active_school_count),
        suspendedSchools: Number(stats.suspended_school_count),
        students: Number(stats.student_count),
      },
      schoolRows,
      auditRows,
      twoFactorEnabled: Boolean(user?.twoFactorEnabled && user.twoFactorSecret),
    };
  });

  return (
    <AppShell>
      <div className="mx-auto max-w-[1180px] px-4 py-7 sm:px-7">
        <nav className="mb-5 text-xs text-slate-400">Administration <span className="mx-2">/</span> <span className="text-slate-600">Superadministration</span></nav>
        <h1 className="font-display text-[32px] text-slate-900">Vue globale</h1>
        <p className="mt-2 text-sm text-slate-500">Statistiques Kelasi App.</p>

        <section className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <article className="rounded-lg border border-[#e5e7eb] bg-white p-5 card-shadow"><p className="text-sm text-slate-500">Écoles</p><p className="mt-2 font-display text-3xl font-bold text-[#12307e]">{dashboard.stats.schools}</p></article>
          <article className="rounded-lg border border-[#e5e7eb] bg-white p-5 card-shadow"><p className="text-sm text-slate-500">Écoles actives</p><p className="mt-2 font-display text-3xl font-bold text-[#059669]">{dashboard.stats.activeSchools}</p></article>
          <article className="rounded-lg border border-[#e5e7eb] bg-white p-5 card-shadow"><p className="text-sm text-slate-500">Élèves (total agrégé)</p><p className="mt-2 font-display text-3xl font-bold text-[#12307e]">{dashboard.stats.students}</p></article>
          <article className="rounded-lg border border-[#e5e7eb] bg-white p-5 card-shadow"><p className="text-sm text-slate-500">Double authentification</p><p className={`mt-2 font-display text-xl font-bold ${dashboard.twoFactorEnabled ? "text-[#059669]" : "text-[#ef4444]"}`}>{dashboard.twoFactorEnabled ? "Active" : "À configurer"}</p></article>
        </section>

        <section className="mt-5 grid gap-5 lg:grid-cols-[1.25fr_0.75fr]">
          <AdminSchoolManager schools={dashboard.schoolRows} />
          <article className="rounded-lg border border-[#e5e7eb] bg-white p-5 card-shadow">
            <h2 className="font-display text-xl">Journal d&apos;actions</h2>
            {dashboard.auditRows.length ? <div className="mt-4 space-y-3">{dashboard.auditRows.map((row) => <div key={row.id} className="border-b border-slate-100 pb-3 text-xs"><p className="font-semibold">{row.action}</p><p className="mt-1 text-slate-400">{row.createdAt.toLocaleString("fr-FR")}</p></div>)}</div> : <p className="mt-4 text-sm text-slate-500">Aucune action privilégiée enregistrée.</p>}
          </article>
        </section>
      </div>
    </AppShell>
  );
}
