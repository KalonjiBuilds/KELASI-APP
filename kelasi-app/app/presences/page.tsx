import AppShell from "@/components/AppShell";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";

export const instant = false;

export default async function PresencesPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const session = await getSession();
  if (!session) redirect("/login");
  const page = Math.max(1, Number((await searchParams).page ?? "1"));
  const pageSize = 10;
  const result = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.school_id', ${session.schoolId ?? ""}, true)`;
    const guardian = session.role === "PARENT"
      ? await tx.guardianStudent.findFirst({ where: { schoolId: session.schoolId ?? "", guardianId: session.id }, include: { student: true } })
      : null;
    if (!guardian) return null;
    const [rows, total] = await Promise.all([
      tx.attendance.findMany({ where: { schoolId: session.schoolId ?? "", studentId: guardian.studentId }, orderBy: { date: "desc" }, skip: (page - 1) * pageSize, take: pageSize }),
      tx.attendance.count({ where: { schoolId: session.schoolId ?? "", studentId: guardian.studentId } }),
    ]);
    return { student: guardian.student, rows, total };
  });
  if (!result) return <AppShell><div className="mx-auto max-w-[1180px] px-7 py-10"><h1 className="font-display text-3xl">Présences</h1><p className="mt-3 text-sm text-slate-500">Aucun enfant lié à ce compte.</p></div></AppShell>;

  const totalPages = Math.max(1, Math.ceil(result.total / pageSize));
  const statusLabel = { PRESENT: "Présent", ABSENT: "Absent", LATE: "Retard", EXCUSED: "Justifié" };
  return (
    <AppShell>
      <div className="mx-auto max-w-[1180px] px-4 py-7 sm:px-7">
        <nav className="mb-5 text-xs text-slate-400">Scolarité <span className="mx-2">/</span> <span className="text-slate-600">Présences</span></nav>
        <h1 className="font-display text-[32px] text-slate-900">Présences</h1>
        <p className="mt-2 text-sm text-slate-500">{result.student.firstName} {result.student.lastName} · {result.student.enrollment}</p>
        <section className="mt-7 overflow-hidden rounded-lg border border-[#e5e7eb] bg-white card-shadow">
          <div className="hidden md:block">
            <table className="w-full text-sm"><thead><tr className="text-left text-slate-400"><th className="px-5 py-4">Date</th><th className="px-5 py-4">Arrivée</th><th className="px-5 py-4">Départ</th><th className="px-5 py-4">Statut</th><th className="px-5 py-4">Justificatif</th></tr></thead>
              <tbody>{result.rows.map((row) => <tr key={row.id} className="border-t border-slate-100"><td className="px-5 py-4">{row.date.toLocaleDateString("fr-FR")}</td><td className="px-5 py-4">{row.arrivedAt ? row.arrivedAt.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) : "—"}</td><td className="px-5 py-4">{row.leftAt ? row.leftAt.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) : "—"}</td><td className="px-5 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${row.status === "PRESENT" ? "bg-emerald-50 text-[#059669]" : row.status === "LATE" ? "bg-orange-50 text-[#f59e0b]" : "bg-red-50 text-[#ef4444]"}`}>{statusLabel[row.status]}</span></td><td className="px-5 py-4 text-slate-500">{row.justification ?? "—"}</td></tr>)}</tbody>
            </table>
          </div>
          <div className="divide-y divide-slate-100 md:hidden">{result.rows.map((row) => <article key={row.id} className="p-4"><div className="flex justify-between"><p className="font-semibold">{row.date.toLocaleDateString("fr-FR")}</p><span className="text-xs font-bold text-[#12307e]">{statusLabel[row.status]}</span></div><p className="mt-2 text-xs text-slate-500">Arrivée : {row.arrivedAt ? row.arrivedAt.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) : "—"} · Départ : {row.leftAt ? row.leftAt.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) : "—"}</p>{row.justification && <p className="mt-2 text-xs text-slate-500">Justificatif : {row.justification}</p>}</article>)}</div>
          <div className="flex justify-between border-t border-slate-100 px-5 py-3 text-xs"><a href={`/presences?page=${Math.max(1, page - 1)}`} className={page <= 1 ? "pointer-events-none text-slate-300" : "font-semibold text-[#12307e]"}>Précédent</a><span className="text-slate-400">{page} / {totalPages}</span><a href={`/presences?page=${Math.min(totalPages, page + 1)}`} className={page >= totalPages ? "pointer-events-none text-slate-300" : "font-semibold text-[#12307e]"}>Suivant</a></div>
        </section>
      </div>
    </AppShell>
  );
}
