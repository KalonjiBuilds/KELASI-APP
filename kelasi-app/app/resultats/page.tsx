import AppShell from "@/components/AppShell";
import { getSession } from "@/lib/auth";
import { averageGradePercentage, appreciationLabels, gradePercentage } from "@/lib/grade-calculations";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { ArrowLeft, ArrowRight, TrendingUp } from "lucide-react";

export const instant = false;

type PageProps = { searchParams: Promise<{ period?: string; page?: string }> };

export default async function ResultsPage({ searchParams }: PageProps) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!["PARENT", "STUDENT"].includes(session.role)) redirect("/dashboard");
  if (!session.schoolId) redirect("/dashboard");

  const params = await searchParams;
  const parsedPeriod = Number.parseInt(params.period ?? "1", 10);
  const period = Number.isFinite(parsedPeriod) ? Math.min(4, Math.max(1, parsedPeriod)) : 1;
  const parsedPage = Number.parseInt(params.page ?? "1", 10);
  const page = Number.isFinite(parsedPage) ? Math.max(1, parsedPage) : 1;
  const pageSize = 8;

  const data = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.school_id', ${session.schoolId!}, true)`;
    const student = session.role === "PARENT"
      ? (await tx.guardianStudent.findFirst({
        where: { schoolId: session.schoolId!, guardianId: session.id },
        orderBy: { studentId: "asc" },
        include: { student: true },
      }))?.student ?? null
      : await tx.student.findFirst({ where: { schoolId: session.schoolId!, userId: session.id } });
    const year = await tx.schoolYear.findFirst({ where: { schoolId: session.schoolId!, active: true }, select: { id: true, name: true } });
    if (!student || !year) return { student, year, published: false as const, grades: [], evolution: [] };
    const report = await tx.reportCard.findUnique({
      where: {
        schoolId_studentId_schoolYearId_period: {
          schoolId: session.schoolId!,
          studentId: student.id,
          schoolYearId: year.id,
          period,
        },
      },
      select: { publishedAt: true },
    });
    if (!report?.publishedAt) return { student, year, published: false as const, grades: [], evolution: [] };

    const periods = await tx.reportCard.findMany({
      where: { schoolId: session.schoolId!, studentId: student.id, schoolYearId: year.id, publishedAt: { not: null } },
      select: { period: true },
    });
    const publishedPeriods = periods.map(({ period: publishedPeriod }) => publishedPeriod);
    const [grades, evolution] = await Promise.all([
      tx.grade.findMany({
        where: { schoolId: session.schoolId!, studentId: student.id, schoolYearId: year.id, period },
        include: { subject: { select: { name: true, maxPoints: true } } },
        orderBy: { subject: { name: "asc" } },
      }),
      publishedPeriods.length
        ? tx.grade.findMany({
          where: { schoolId: session.schoolId!, studentId: student.id, schoolYearId: year.id, period: { in: publishedPeriods } },
          include: { subject: { select: { name: true, maxPoints: true } } },
          orderBy: [{ period: "asc" }, { subject: { name: "asc" } }],
        })
        : Promise.resolve([]),
    ]);
    return { student, year, published: true as const, grades, evolution };
  });

  if (!data.student) {
    return <AppShell><div className="mx-auto max-w-[1180px] px-4 py-10 sm:px-7"><h1 className="font-display text-3xl">Résultats</h1><p className="mt-3 text-sm text-slate-500">Aucun élève n’est lié à ce compte.</p></div></AppShell>;
  }
  if (!data.year) {
    return <AppShell><div className="mx-auto max-w-[1180px] px-4 py-10 sm:px-7"><h1 className="font-display text-3xl">Résultats</h1><p className="mt-3 text-sm text-slate-500">Aucune année scolaire active.</p></div></AppShell>;
  }

  const isKindergarten = data.evolution.some((grade) => grade.value === null);
  const average = averageGradePercentage(data.grades.map((grade) => ({
    value: grade.value === null ? null : Number(grade.value),
    maxPoints: Number(grade.subject.maxPoints),
  })));
  const numericGrades = data.grades.filter((grade) => grade.value !== null);
  const strongest = numericGrades.reduce<(typeof numericGrades)[number] | null>(
    (best, grade) => !best || gradePercentage({ value: Number(grade.value), maxPoints: Number(grade.subject.maxPoints) })! > gradePercentage({ value: Number(best.value), maxPoints: Number(best.subject.maxPoints) })! ? grade : best,
    null,
  );
  const improve = numericGrades.reduce<(typeof numericGrades)[number] | null>(
    (lowest, grade) => !lowest || gradePercentage({ value: Number(grade.value), maxPoints: Number(grade.subject.maxPoints) })! < gradePercentage({ value: Number(lowest.value), maxPoints: Number(lowest.subject.maxPoints) })! ? grade : lowest,
    null,
  );
  const total = data.grades.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const visibleGrades = data.grades.slice((page - 1) * pageSize, page * pageSize);
  const evolutionAverage = [1, 2, 3, 4].map((itemPeriod) => {
    const values = data.evolution
      .filter((grade) => grade.period === itemPeriod)
      .map((grade) => gradePercentage({
        value: grade.value === null ? null : Number(grade.value),
        maxPoints: Number(grade.subject.maxPoints),
      }))
      .filter((value): value is number => value !== null);
    return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
  });
  const chartHeight = 180;
  const points = evolutionAverage
    .map((value, index) => value === null ? null : `${40 + index * (460 / 3)},${chartHeight - 25 - (value / 100) * 130}`)
    .filter((value): value is string => value !== null)
    .join(" ");

  return (
    <AppShell>
      <div className="mx-auto max-w-[1180px] px-4 py-7 sm:px-7">
        <nav className="mb-5 text-xs text-slate-400">Scolarité <span className="mx-2">/</span> <span className="text-slate-600">Résultats</span></nav>
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div><h1 className="font-display text-[32px] text-slate-900">Résultats scolaires</h1><p className="mt-2 text-sm text-slate-500">{data.student.firstName} {data.student.lastName} · {data.student.enrollment} · {data.year.name}</p></div>
          <div className="flex rounded-lg border border-slate-200 bg-white p-1">
            {[1, 2, 3, 4].map((item) => <a key={item} href={`/resultats?period=${item}`} style={period === item ? { backgroundColor: "color-mix(in srgb, var(--brand-primary) 12%, white)" } : undefined} className={`rounded-md px-3 py-2 text-xs font-semibold ${period === item ? "text-[var(--brand-primary)]" : "text-slate-500"}`}>Période {item}</a>)}
          </div>
        </div>

        {!data.published ? (
          <section className="mt-7 rounded-lg border border-slate-200 bg-white p-8 text-center card-shadow">
            <h2 className="font-display text-xl">Résultats non publiés</h2>
            <p className="mt-2 text-sm text-slate-500">L’école n’a pas encore publié les résultats de cette période.</p>
          </section>
        ) : (
          <>
            {!isKindergarten && (
              <section className="mt-7 grid gap-5 lg:grid-cols-[1.4fr_0.6fr]">
                <article className="rounded-lg border border-[#e5e7eb] bg-white p-5 card-shadow">
                  <div className="flex items-center justify-between"><div><h2 className="font-display text-xl">Évolution générale</h2><p className="mt-1 text-sm text-slate-500">Moyenne des pourcentages publiés</p></div><TrendingUp size={20} className="text-[var(--brand-secondary)]" /></div>
                  <svg viewBox="0 0 560 180" className="mt-5 h-[180px] w-full" role="img" aria-label="Graphique d’évolution des moyennes publiées">
                    {[25, 55, 85, 115, 145].map((y) => <line key={y} x1="40" x2="500" y1={y} y2={y} stroke="#eef0f4" />)}
                    {points && <polyline points={points} fill="none" stroke="var(--brand-secondary)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />}
                    {evolutionAverage.map((value, index) => value === null ? null : <g key={index}><circle cx={40 + index * (460 / 3)} cy={chartHeight - 25 - (value / 100) * 130} r="5" fill="var(--brand-primary)" /><text x={32 + index * (460 / 3)} y={chartHeight - 37 - (value / 100) * 130} fontSize="12" fill="var(--brand-primary)">{Math.round(value)}%</text><text x={26 + index * (460 / 3)} y="170" fontSize="12" fill="#64748b">P{index + 1}</text></g>)}
                  </svg>
                </article>
                <article className="relative overflow-hidden rounded-lg border border-[#e5e7eb] bg-white p-5 card-shadow">
                  <div className="absolute inset-x-0 top-0 h-1 bg-[#059669]" />
                  <p className="text-sm text-slate-500">Moyenne de la période</p><p className="mt-2 font-display text-4xl font-bold text-[var(--brand-primary)]">{average === null ? "—" : `${average.toFixed(1)}%`}</p>
                  {strongest && improve && <div className="mt-5 space-y-3 text-sm"><p><span className="font-semibold text-[#059669]">Point fort :</span> {strongest.subject.name}</p><p><span className="font-semibold text-[#f59e0b]">À améliorer :</span> {improve.subject.name}</p><p className="leading-6 text-slate-500">Conseil : reprendre 20 minutes les exercices de {improve.subject.name.toLowerCase()} chaque semaine.</p></div>}
                </article>
              </section>
            )}
            <section className="mt-5 overflow-hidden rounded-lg border border-[#e5e7eb] bg-white card-shadow">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><h2 className="font-display text-xl">Détail par matière</h2><span className="text-xs text-slate-400">{total} matière(s)</span></div>
              {visibleGrades.length ? visibleGrades.map((grade) => (
                <div key={grade.id} className="flex flex-col justify-between gap-2 border-b border-slate-100 px-5 py-4 last:border-0 sm:flex-row sm:items-center">
                  <div><p className="text-sm font-semibold">{grade.subject.name}</p><p className="mt-1 text-xs text-slate-400">Période {period}</p></div>
                  {grade.value === null ? (
                    <span className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-800">{appreciationLabels[grade.appreciation as keyof typeof appreciationLabels] ?? "Appréciation enregistrée"}</span>
                  ) : (
                    <div className="text-right"><p className="font-display text-xl font-bold text-[var(--brand-primary)]">{Number(grade.value)} / {Number(grade.subject.maxPoints)}</p><span className="text-xs text-slate-500">{gradePercentage({ value: Number(grade.value), maxPoints: Number(grade.subject.maxPoints) })?.toFixed(1)}%</span></div>
                  )}
                </div>
              )) : <div className="px-5 py-10 text-center text-sm text-slate-500">Aucun résultat publié pour cette période.</div>}
              <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3">
                <a href={`/resultats?period=${period}&page=${Math.max(1, page - 1)}`} aria-disabled={page <= 1} className={`flex items-center gap-1 text-xs font-semibold ${page <= 1 ? "pointer-events-none text-slate-300" : "text-[var(--brand-primary)]"}`}><ArrowLeft size={14} />Précédent</a>
                <span className="text-xs text-slate-400">{page} / {totalPages}</span>
                <a href={`/resultats?period=${period}&page=${Math.min(totalPages, page + 1)}`} aria-disabled={page >= totalPages} className={`flex items-center gap-1 text-xs font-semibold ${page >= totalPages ? "pointer-events-none text-slate-300" : "text-[var(--brand-primary)]"}`}>Suivant<ArrowRight size={14} /></a>
              </div>
            </section>
          </>
        )}
      </div>
    </AppShell>
  );
}
