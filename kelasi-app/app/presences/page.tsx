import AppShell from "@/components/AppShell";
import { getSession } from "@/lib/auth";
import { homePathForRole } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import Link from "next/link";

export const instant = false;

type PageProps = { searchParams: Promise<{ page?: string; studentId?: string }> };
const statusLabel = { PRESENT: "Présent", ABSENT: "Absent", LATE: "Retard", EXCUSED: "Justifié" };

export default async function PresencesPage({ searchParams }: PageProps) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!["PARENT", "STUDENT"].includes(session.role) || !session.schoolId) redirect(homePathForRole(session.role));
  const params = await searchParams;
  const parsedPage = Number.parseInt(params.page ?? "1", 10);
  const page = Number.isFinite(parsedPage) ? Math.max(1, parsedPage) : 1;
  const pageSize = 10;
  const result = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.school_id', ${session.schoolId!}, true)`;
    const children = session.role === "PARENT"
      ? await tx.guardianStudent.findMany({
        where: { schoolId: session.schoolId!, guardianId: session.id },
        orderBy: { student: { lastName: "asc" } },
        include: { student: true },
      })
      : [];
    const selectedStudent = session.role === "STUDENT"
      ? await tx.student.findFirst({ where: { schoolId: session.schoolId!, userId: session.id } })
      : children.find(({ studentId }) => studentId === params.studentId)?.student ?? children[0]?.student ?? null;
    if (!selectedStudent) return { children: children.map(({ student }) => student), student: null, rows: [], total: 0 };
    const where = { schoolId: session.schoolId!, studentId: selectedStudent.id };
    const [rows, total] = await Promise.all([
      tx.attendance.findMany({ where, orderBy: { date: "desc" }, skip: (page - 1) * pageSize, take: pageSize }),
      tx.attendance.count({ where }),
    ]);
    return { children: children.map(({ student }) => student), student: selectedStudent, rows, total };
  });
  if (!result.student) {
    return <AppShell><div className="mx-auto max-w-[1180px] px-4 py-10 sm:px-7"><h1 className="font-display text-3xl">Présences</h1><p className="mt-3 text-sm text-slate-500">Aucun élève n’est lié à ce compte.</p></div></AppShell>;
  }

  const totalPages = Math.max(1, Math.ceil(result.total / pageSize));
  const studentParam = session.role === "PARENT" ? `studentId=${encodeURIComponent(result.student.id)}&` : "";
  return (
    <AppShell>
      <div className="mx-auto max-w-[1180px] px-4 py-7 sm:px-7">
        <nav className="mb-5 text-xs text-slate-400">Scolarité <span className="mx-2">/</span> <span className="text-slate-600">Présences</span></nav>
        <h1 className="font-display text-[32px] text-slate-900">Présences</h1>
        <p className="mt-2 text-sm text-slate-500">{result.student.firstName} {result.student.lastName} · {result.student.enrollment}</p>
        {result.children.length > 1 && <nav aria-label="Choisir un enfant" className="mt-4 flex flex-wrap gap-2">{result.children.map((child) => <Link key={child.id} href={`/presences?studentId=${encodeURIComponent(child.id)}`} aria-current={child.id === result.student!.id ? "page" : undefined} className={`rounded-full px-3 py-2 text-xs font-semibold ${child.id === result.student!.id ? "bg-[var(--brand-primary)] text-[var(--brand-on-primary)]" : "border border-slate-200 bg-white text-slate-600"}`}>{child.firstName} {child.lastName}</Link>)}</nav>}
        <section className="mt-7 overflow-hidden rounded-lg border border-[#e5e7eb] bg-white card-shadow">
          <div className="hidden md:block">
            <table className="w-full text-sm"><thead><tr className="text-left text-slate-400"><th className="px-5 py-4">Date</th><th className="px-5 py-4">Arrivée</th><th className="px-5 py-4">Départ</th><th className="px-5 py-4">Statut</th><th className="px-5 py-4">Justificatif</th></tr></thead>
              <tbody>{result.rows.map((row) => <tr key={row.id} className="border-t border-slate-100"><td className="px-5 py-4">{row.date.toLocaleDateString("fr-FR")}</td><td className="px-5 py-4">{row.arrivedAt?.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) ?? "—"}</td><td className="px-5 py-4">{row.leftAt?.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) ?? "—"}</td><td className="px-5 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${row.status === "PRESENT" ? "bg-emerald-50 text-emerald-700" : row.status === "LATE" ? "bg-orange-50 text-orange-700" : row.status === "EXCUSED" ? "bg-blue-50 text-blue-700" : "bg-red-50 text-red-700"}`}>{statusLabel[row.status]}</span></td><td className="px-5 py-4 text-slate-500">{row.justification ?? "—"}</td></tr>)}</tbody>
            </table>
          </div>
          <div className="divide-y divide-slate-100 md:hidden">{result.rows.map((row) => <article key={row.id} className="p-4"><div className="flex justify-between gap-2"><p className="font-semibold">{row.date.toLocaleDateString("fr-FR")}</p><span className="text-xs font-bold text-[var(--brand-primary)]">{statusLabel[row.status]}</span></div><p className="mt-2 text-xs text-slate-500">Arrivée : {row.arrivedAt?.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) ?? "—"} · Départ : {row.leftAt?.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) ?? "—"}</p>{row.justification && <p className="mt-2 text-xs text-slate-500">Justificatif : {row.justification}</p>}</article>)}</div>
          {!result.rows.length && <p className="px-5 py-10 text-center text-sm text-slate-500">Aucune présence enregistrée.</p>}
          <div className="flex justify-between border-t border-slate-100 px-5 py-3 text-xs"><Link href={`/presences?${studentParam}page=${Math.max(1, page - 1)}`} aria-disabled={page <= 1} className={page <= 1 ? "pointer-events-none text-slate-300" : "font-semibold text-[var(--brand-primary)]"}>Précédent</Link><span className="text-slate-400">{page} / {totalPages}</span><Link href={`/presences?${studentParam}page=${Math.min(totalPages, page + 1)}`} aria-disabled={page >= totalPages} className={page >= totalPages ? "pointer-events-none text-slate-300" : "font-semibold text-[var(--brand-primary)]"}>Suivant</Link></div>
        </section>
      </div>
    </AppShell>
  );
}
