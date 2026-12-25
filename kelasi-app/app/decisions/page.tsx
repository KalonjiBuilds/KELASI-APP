import AppShell from "@/components/AppShell";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";

export const instant = false;
const labels = { ADMITTED: "Admis", POSTPONED: "Ajourné", EXCLUDED: "Exclu", SANCTION: "Sanction" };

export default async function DecisionsPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const result = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.school_id', ${session.schoolId ?? ""}, true)`;
    const guardian = session.role === "PARENT"
      ? await tx.guardianStudent.findFirst({ where: { schoolId: session.schoolId ?? "", guardianId: session.id }, include: { student: true } })
      : null;
    if (!guardian) return null;
    const rows = await tx.decision.findMany({ where: { schoolId: session.schoolId ?? "", studentId: guardian.studentId }, orderBy: { decidedAt: "desc" }, take: 20 });
    return { student: guardian.student, rows };
  });
  if (!result) return <AppShell><div className="mx-auto max-w-[1180px] px-7 py-10"><h1 className="font-display text-3xl">Décisions</h1><p className="mt-3 text-sm text-slate-500">Aucun enfant lié à ce compte.</p></div></AppShell>;

  return (
    <AppShell>
      <div className="mx-auto max-w-[1180px] px-4 py-7 sm:px-7">
        <nav className="mb-5 text-xs text-slate-400">Scolarité <span className="mx-2">/</span> <span className="text-slate-600">Décisions</span></nav>
        <h1 className="font-display text-[32px] text-slate-900">Décisions scolaires</h1>
        <p className="mt-2 text-sm text-slate-500">{result.student.firstName} {result.student.lastName} · {result.student.enrollment}</p>
        <section className="mt-7 rounded-lg border border-[#e5e7eb] bg-white p-5 card-shadow">
          {result.rows.length ? <div className="relative ml-2 space-y-7 border-l border-slate-200 pl-6">{result.rows.map((row) => <article key={row.id} className="relative"><span className="absolute -left-[31px] top-1 h-3 w-3 rounded-full border-2 border-white bg-[#12307e]" /><div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start"><div><h2 className="font-display text-lg">{labels[row.type]}</h2><p className="mt-1 text-sm leading-6 text-slate-500">{row.reason}</p></div><time className="shrink-0 text-xs text-slate-400">{row.decidedAt.toLocaleDateString("fr-FR")}</time></div><button className="mt-3 text-xs font-semibold text-[#2563eb]">Voir les détails →</button></article>)}</div> : <p className="py-8 text-center text-sm text-slate-500">Aucune décision enregistrée.</p>}
        </section>
      </div>
    </AppShell>
  );
}
