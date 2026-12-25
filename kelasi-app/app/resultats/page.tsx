import AppShell from "@/components/AppShell";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { ArrowLeft, ArrowRight, TrendingUp } from "lucide-react";

export const instant = false;

type PageProps = {
  searchParams: Promise<{ period?: string; page?: string }>;
};

export default async function ResultsPage({ searchParams }: PageProps) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!["PARENT", "STUDENT"].includes(session.role)) redirect("/dashboard");

  const params = await searchParams;
  const period = Number(params.period ?? "2");
  const page = Math.max(1, Number(params.page ?? "1"));
  const pageSize = 5;

  const linked = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.school_id', ${session.schoolId ?? ""}, true)`;
    if (session.role === "PARENT") {
      return tx.guardianStudent.findFirst({
        where: { schoolId: session.schoolId ?? "", guardianId: session.id },
        include: { student: true },
        orderBy: { studentId: "asc" },
      });
    }
    return null;
  });

  if (!linked) {
    return (
      <AppShell>
        <div className="mx-auto max-w-[1180px] px-4 py-10 sm:px-7">
          <h1 className="font-display text-3xl">Résultats</h1>
          <p className="mt-3 text-sm text-slate-500">Aucun enfant n&apos;est lié à ce compte.</p>
        </div>
      </AppShell>
    );
  }

  const student = linked.student;
  const { grades, total } = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.school_id', ${session.schoolId ?? ""}, true)`;
    const [rows, count] = await Promise.all([
      tx.grade.findMany({
        where: { schoolId: session.schoolId ?? "", studentId: student.id, period },
        include: { subject: true },
        orderBy: { subject: { name: "asc" } },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      tx.grade.count({
        where: { schoolId: session.schoolId ?? "", studentId: student.id, period },
      }),
    ]);
    return { grades: rows, total: count };
  });

  const evolution = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.school_id', ${session.schoolId ?? ""}, true)`;
    return tx.grade.findMany({
      where: { schoolId: session.schoolId ?? "", studentId: student.id, period: { in: [1, 2] } },
      include: { subject: true },
      orderBy: [{ period: "asc" }, { subject: { name: "asc" } }],
    });
  });

  const average = grades.length
    ? grades.reduce((sum, grade) => sum + Number(grade.value), 0) / grades.length
    : 0;
  const strongest = grades.reduce<(typeof grades)[number] | null>(
    (best, grade) => !best || Number(grade.value) > Number(best.value) ? grade : best,
    null,
  );
  const improve = grades.reduce<(typeof grades)[number] | null>(
    (lowest, grade) => !lowest || Number(grade.value) < Number(lowest.value) ? grade : lowest,
    null,
  );
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const evolutionAverage = [1, 2].map((itemPeriod) => {
    const values = evolution.filter((grade) => grade.period === itemPeriod).map((grade) => Number(grade.value));
    return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
  });

  const chartWidth = 560;
  const chartHeight = 180;
  const points = evolutionAverage.map((value, index) => {
    const x = 40 + index * 220;
    const y = chartHeight - 25 - (value / 100) * 130;
    return `${x},${y}`;
  }).join(" ");

  return (
    <AppShell>
      <div className="mx-auto max-w-[1180px] px-4 py-7 sm:px-7">
        <nav className="mb-5 text-xs text-slate-400">Scolarité <span className="mx-2">/</span> <span className="text-slate-600">Résultats</span></nav>
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="font-display text-[32px] text-slate-900">Résultats scolaires</h1>
            <p className="mt-2 text-sm text-slate-500">{student.firstName} {student.lastName} · {student.enrollment}</p>
          </div>
          <div className="flex rounded-lg border border-slate-200 bg-white p-1">
            {[1, 2, 3].map((item) => (
              <a key={item} href={`/resultats?period=${item}`} className={`rounded-md px-3 py-2 text-xs font-semibold ${period === item ? "bg-[#e8eaf3] text-[#12307e]" : "text-slate-500"}`}>
                Période {item}
              </a>
            ))}
          </div>
        </div>

        <section className="mt-7 grid gap-5 lg:grid-cols-[1.4fr_0.6fr]">
          <article className="rounded-lg border border-[#e5e7eb] bg-white p-5 card-shadow">
            <div className="flex items-center justify-between">
              <div><h2 className="font-display text-xl">Évolution générale</h2><p className="mt-1 text-sm text-slate-500">Moyennes sur 100</p></div>
              <TrendingUp size={20} className="text-[#2563eb]" />
            </div>
            <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="mt-5 h-[180px] w-full" role="img" aria-label="Graphique d’évolution des moyennes">
              {[25, 55, 85, 115, 145].map((y) => <line key={y} x1="40" x2="500" y1={y} y2={y} stroke="#eef0f4" />)}
              {points && <polyline points={points} fill="none" stroke="#2563eb" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />}
              {evolutionAverage.map((value, index) => {
                const x = 40 + index * 220;
                const y = chartHeight - 25 - (value / 100) * 130;
                return <g key={index}><circle cx={x} cy={y} r="5" fill="#12307e" /><text x={x - 8} y={y - 12} fontSize="12" fill="#12307e">{Math.round(value)}%</text><text x={x - 14} y="170" fontSize="12" fill="#64748b">P{index + 1}</text></g>;
              })}
            </svg>
          </article>

          <article className="relative overflow-hidden rounded-lg border border-[#e5e7eb] bg-white p-5 card-shadow">
            <div className="absolute inset-x-0 top-0 h-1 bg-[#059669]" />
            <p className="text-sm text-slate-500">Moyenne de la période</p>
            <p className="mt-2 font-display text-4xl font-bold text-[#12307e]">{average.toFixed(1)}%</p>
            {strongest && improve && (
              <div className="mt-5 space-y-3 text-sm">
                <p><span className="font-semibold text-[#059669]">Point fort :</span> {strongest.subject.name}</p>
                <p><span className="font-semibold text-[#f59e0b]">À améliorer :</span> {improve.subject.name}</p>
                <p className="leading-6 text-slate-500">
                  Conseil : reprendre 20 minutes les exercices de {improve.subject.name.toLowerCase()} chaque semaine.
                </p>
              </div>
            )}
          </article>
        </section>

        <section className="mt-5 overflow-hidden rounded-lg border border-[#e5e7eb] bg-white card-shadow">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h2 className="font-display text-xl">Détail par matière</h2>
            <span className="text-xs text-slate-400">{total} matières</span>
          </div>
          {grades.length ? grades.map((grade) => (
            <div key={grade.id} className="flex items-center justify-between border-b border-slate-100 px-5 py-4 last:border-0">
              <div><p className="text-sm font-semibold">{grade.subject.name}</p><p className="mt-1 text-xs text-slate-400">Période {period}</p></div>
              <div className="text-right"><p className="font-display text-xl font-bold text-[#12307e]">{Number(grade.value)} / 100</p><span className={`text-xs ${Number(grade.value) >= 75 ? "text-[#059669]" : "text-[#f59e0b]"}`}>{Number(grade.value) >= 75 ? "Très bien" : "À consolider"}</span></div>
            </div>
          )) : (
            <div className="px-5 py-10 text-center text-sm text-slate-500">Aucun résultat pour cette période.</div>
          )}
          <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3">
            <a href={`/resultats?period=${period}&page=${Math.max(1, page - 1)}`} aria-disabled={page <= 1} className={`flex items-center gap-1 text-xs font-semibold ${page <= 1 ? "pointer-events-none text-slate-300" : "text-[#12307e]"}`}><ArrowLeft size={14} />Précédent</a>
            <span className="text-xs text-slate-400">{page} / {totalPages}</span>
            <a href={`/resultats?period=${period}&page=${Math.min(totalPages, page + 1)}`} aria-disabled={page >= totalPages} className={`flex items-center gap-1 text-xs font-semibold ${page >= totalPages ? "pointer-events-none text-slate-300" : "text-[#12307e]"}`}>Suivant<ArrowRight size={14} /></a>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
