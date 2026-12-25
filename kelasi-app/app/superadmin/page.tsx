import AppShell from "@/components/AppShell";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";

export const instant = false;

export default async function SuperAdminPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== "SUPERADMIN") redirect("/dashboard");

  const [schools, students, schoolRows, auditRows] = await Promise.all([
    prisma.school.count(),
    prisma.student.count(),
    prisma.school.findMany({ orderBy: { name: "asc" }, take: 50 }),
    prisma.auditLog.findMany({ where: { actorId: session.id }, orderBy: { createdAt: "desc" }, take: 10 }),
  ]);

  return (
    <AppShell>
      <div className="mx-auto max-w-[1180px] px-4 py-7 sm:px-7">
        <nav className="mb-5 text-xs text-slate-400">Administration <span className="mx-2">/</span> <span className="text-slate-600">Superadministration</span></nav>
        <h1 className="font-display text-[32px] text-slate-900">Vue globale</h1>
        <p className="mt-2 text-sm text-slate-500">Statistiques Kelasi App.</p>

        <section className="mt-7 grid gap-5 sm:grid-cols-3">
          <article className="rounded-lg border border-[#e5e7eb] bg-white p-6 card-shadow"><p className="text-sm text-slate-500">Écoles</p><p className="mt-2 font-display text-4xl font-bold text-[#12307e]">{schools}</p></article>
          <article className="rounded-lg border border-[#e5e7eb] bg-white p-6 card-shadow"><p className="text-sm text-slate-500">Élèves</p><p className="mt-2 font-display text-4xl font-bold text-[#12307e]">{students}</p></article>
          <article className="rounded-lg border border-[#e5e7eb] bg-white p-6 card-shadow"><p className="text-sm text-slate-500">Double authentification</p><p className="mt-2 font-display text-2xl font-bold text-[#059669]">Obligatoire</p></article>
        </section>

        <section className="mt-5 grid gap-5 lg:grid-cols-[1.25fr_0.75fr]">
          <article className="overflow-hidden rounded-lg border border-[#e5e7eb] bg-white card-shadow">
            <div className="border-b border-slate-100 px-5 py-4"><h2 className="font-display text-xl">Écoles</h2></div>
            <div className="divide-y divide-slate-100">
              {schoolRows.map((school) => (
                <div key={school.id} className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center">
                  <div><p className="text-sm font-semibold">{school.name}</p><p className="mt-1 text-xs text-slate-400">Code {school.code}</p></div>
                  <div className="flex items-center gap-2">
                    <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${school.status === "ACTIVE" ? "bg-emerald-50 text-[#059669]" : "bg-red-50 text-[#ef4444]"}`}>{school.status === "ACTIVE" ? "Active" : "Suspendue"}</span>
                    <button data-school-id={school.id} data-status={school.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE"} className="school-status h-8 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-[#12307e]">{school.status === "ACTIVE" ? "Suspendre" : "Activer"}</button>
                  </div>
                </div>
              ))}
            </div>
          </article>
          <article className="rounded-lg border border-[#e5e7eb] bg-white p-5 card-shadow">
            <h2 className="font-display text-xl">Journal d&apos;actions</h2>
            {auditRows.length ? <div className="mt-4 space-y-3">{auditRows.map((row) => <div key={row.id} className="border-b border-slate-100 pb-3 text-xs"><p className="font-semibold">{row.action}</p><p className="mt-1 text-slate-400">{row.createdAt.toLocaleString("fr-FR")}</p></div>)}</div> : <p className="mt-4 text-sm text-slate-500">Aucune action privilégiée enregistrée.</p>}
          </article>
        </section>
      </div>
      <script dangerouslySetInnerHTML={{ __html: `
        document.querySelectorAll('.school-status').forEach((button) => button.addEventListener('click', async () => {
          const response = await fetch('/api/ecole/school-status', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ schoolId: button.dataset.schoolId, status: button.dataset.status }) });
          alert(response.ok ? 'Statut de l’ecole mis à jour.' : (await response.json()).error);
          if (response.ok) location.reload();
        }));
      ` }} />
    </AppShell>
  );
}
