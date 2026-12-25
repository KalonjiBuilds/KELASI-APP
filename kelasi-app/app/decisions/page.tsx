import AppShell from "@/components/AppShell";
import { getSession } from "@/lib/auth";
import { homePathForRole } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import Link from "next/link";

export const instant = false;
const labels = { ADMITTED: "Admis", POSTPONED: "Ajourné", EXCLUDED: "Exclu", SANCTION: "Sanction" };

export default async function DecisionsPage({ searchParams }: { searchParams: Promise<{ studentId?: string }> }) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== "PARENT" || !session.schoolId) redirect(homePathForRole(session.role));
  const params = await searchParams;
  const result = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.school_id', ${session.schoolId!}, true)`;
    const children = await tx.guardianStudent.findMany({
      where: { schoolId: session.schoolId!, guardianId: session.id },
      orderBy: { student: { lastName: "asc" } },
      include: { student: true },
    });
    const student = children.find(({ studentId }) => studentId === params.studentId)?.student ?? children[0]?.student ?? null;
    if (!student) return { children: [], student: null, rows: [] };
    const rows = await tx.decision.findMany({
      where: { schoolId: session.schoolId!, studentId: student.id },
      orderBy: { decidedAt: "desc" },
      take: 50,
    });
    return { children: children.map(({ student: child }) => child), student, rows };
  });
  if (!result.student) return <AppShell><div className="mx-auto max-w-[1180px] px-4 py-10 sm:px-7"><h1 className="font-display text-3xl">Décisions</h1><p className="mt-3 text-sm text-slate-500">Aucun enfant lié à ce compte.</p></div></AppShell>;

  return (
    <AppShell>
      <div className="mx-auto max-w-[1180px] px-4 py-7 sm:px-7">
        <nav className="mb-5 text-xs text-slate-400">Scolarité <span className="mx-2">/</span> <span className="text-slate-600">Décisions</span></nav>
        <h1 className="font-display text-[32px] text-slate-900">Décisions scolaires</h1>
        <p className="mt-2 text-sm text-slate-500">{result.student.firstName} {result.student.lastName} · {result.student.enrollment}</p>
        {result.children.length > 1 && <nav aria-label="Choisir un enfant" className="mt-4 flex flex-wrap gap-2">{result.children.map((child) => <Link key={child.id} href={`/decisions?studentId=${encodeURIComponent(child.id)}`} aria-current={child.id === result.student!.id ? "page" : undefined} className={`rounded-full px-3 py-2 text-xs font-semibold ${child.id === result.student!.id ? "bg-[var(--brand-primary)] text-[var(--brand-on-primary)]" : "border border-slate-200 bg-white text-slate-600"}`}>{child.firstName} {child.lastName}</Link>)}</nav>}
        <section className="mt-7 rounded-lg border border-[#e5e7eb] bg-white p-5 card-shadow">
          {result.rows.length ? <div className="relative ml-2 space-y-7 border-l border-slate-200 pl-6">{result.rows.map((row) => <article key={row.id} className="relative"><span className="absolute -left-[31px] top-1 h-3 w-3 rounded-full border-2 border-white bg-[var(--brand-primary)]" /><div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start"><div><h2 className="font-display text-lg">{labels[row.type]}</h2><p className="mt-1 text-sm leading-6 text-slate-500">{row.reason}</p></div><time className="shrink-0 text-xs text-slate-400">{row.decidedAt.toLocaleDateString("fr-FR")}</time></div></article>)}</div> : <p className="py-8 text-center text-sm text-slate-500">Aucune décision enregistrée.</p>}
        </section>
      </div>
    </AppShell>
  );
}
