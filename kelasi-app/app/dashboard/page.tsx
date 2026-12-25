import AppShell from "@/components/AppShell";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { homePathForRole } from "@/lib/roles";
import { averageGradePercentage } from "@/lib/grade-calculations";
import { ArrowRight, BarChart3, ClipboardCheck, Clock3, ReceiptText, TrendingUp } from "lucide-react";

export const instant = false;

export default async function DashboardPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!["PARENT", "STUDENT"].includes(session.role)) redirect(homePathForRole(session.role));

  const data = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.school_id', ${session.schoolId ?? ""}, true)`;
    const year = await tx.schoolYear.findFirst({
      where: { schoolId: session.schoolId ?? "", active: true },
      select: { id: true },
    });
    if (session.role === "PARENT") {
      const guardian = await tx.guardianStudent.findFirst({
        where: { schoolId: session.schoolId ?? "", guardianId: session.id },
        include: { student: true },
      });
      if (!guardian) return { student: null, grades: [], attendanceCount: 0, lateCount: 0 };

      const report = year ? await tx.reportCard.findUnique({
        where: {
          schoolId_studentId_schoolYearId_period: {
            schoolId: session.schoolId ?? "",
            studentId: guardian.studentId,
            schoolYearId: year.id,
            period: 2,
          },
        },
        select: { publishedAt: true },
      }) : null;
      const [grades, attendanceCount, lateCount] = await Promise.all([
        year && report?.publishedAt
          ? tx.grade.findMany({
            where: { schoolId: session.schoolId ?? "", studentId: guardian.studentId, schoolYearId: year.id, period: 2 },
            include: { subject: true },
            take: 4,
            orderBy: { subject: { name: "asc" } },
          })
          : Promise.resolve([]),
        tx.attendance.count({
          where: { schoolId: session.schoolId ?? "", studentId: guardian.studentId, status: "ABSENT" },
        }),
        tx.attendance.count({
          where: { schoolId: session.schoolId ?? "", studentId: guardian.studentId, status: "LATE" },
        }),
      ]);
      return { student: guardian.student, grades, attendanceCount, lateCount };
    }
    if (session.role === "STUDENT") {
      const student = await tx.student.findFirst({
        where: { userId: session.id, schoolId: session.schoolId ?? "" },
      });
      if (!student) return { student: null, grades: [], attendanceCount: 0, lateCount: 0 };

      const report = year ? await tx.reportCard.findUnique({
        where: {
          schoolId_studentId_schoolYearId_period: {
            schoolId: session.schoolId ?? "",
            studentId: student.id,
            schoolYearId: year.id,
            period: 2,
          },
        },
        select: { publishedAt: true },
      }) : null;
      const [grades, attendanceCount, lateCount] = await Promise.all([
        year && report?.publishedAt
          ? tx.grade.findMany({
            where: { schoolId: session.schoolId ?? "", studentId: student.id, schoolYearId: year.id, period: 2 },
            include: { subject: true },
            take: 4,
            orderBy: { subject: { name: "asc" } },
          })
          : Promise.resolve([]),
        tx.attendance.count({
          where: { schoolId: session.schoolId ?? "", studentId: student.id, status: "ABSENT" },
        }),
        tx.attendance.count({
          where: { schoolId: session.schoolId ?? "", studentId: student.id, status: "LATE" },
        }),
      ]);
      return { student, grades, attendanceCount, lateCount };
    }
    return { student: null, grades: [], attendanceCount: 0, lateCount: 0 };
  });

  const average = averageGradePercentage(data.grades.map((grade) => ({
    value: grade.value === null ? null : Number(grade.value),
    maxPoints: Number(grade.subject.maxPoints),
  })));
  const kindergartenResults = data.grades.length > 0 && data.grades.every((grade) => grade.value === null);
  const cards = [
    { label: "Moyenne générale", value: kindergartenResults ? "Appréciations" : average === null ? "—" : `${average.toFixed(0)}%`, change: data.grades.length ? "Période 2 publiée" : "Résultats non publiés", icon: BarChart3, color: "text-blue-600" },
    { label: "Présences", value: "94%", change: `${data.attendanceCount} absence(s)`, icon: ClipboardCheck, color: "text-emerald-600" },
    { label: "Retards", value: String(data.lateCount), change: "Ce trimestre", icon: Clock3, color: "text-orange-500" },
  ];
  if (session.role === "PARENT") {
    cards.push({ label: "Solde à payer", value: "45 USD", change: "Échéance 10/02", icon: ReceiptText, color: "text-red-500" });
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-[1180px] px-4 py-7 sm:px-7">
        <nav className="mb-5 text-xs text-slate-400"><span>Accueil</span><span className="mx-2">/</span><span className="text-slate-600">Tableau de bord</span></nav>
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div><h1 className="font-display text-[32px] leading-tight text-slate-900">Bonjour, {session.fullName.split(" ")[0]}</h1><p className="mt-2 text-sm text-slate-500">{session.role === "STUDENT" ? "Voici votre suivi scolaire." : "Voici le suivi scolaire de vos enfants."}</p></div>
          {session.role === "PARENT" && <button className="h-10 rounded-lg border border-[#e5e7eb] bg-white px-4 text-sm font-semibold text-[var(--brand-primary)] card-shadow">Changer d&apos;enfant</button>}
        </div>

        {data.student ? (
          <section className="mt-7 rounded-lg border border-[#e5e7eb] bg-white p-4 card-shadow sm:p-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-slate-100 font-display text-lg font-bold text-[var(--brand-primary)]">{data.student.firstName[0]}{data.student.lastName[0]}</div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2"><h2 className="font-display text-xl text-slate-900">{data.student.firstName} {data.student.lastName}</h2><span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-[#059669]">Actif</span></div>
                <p className="mt-1 text-sm text-slate-500">Matricule {data.student.enrollment}</p>
              </div>
              <a href="/resultats" className="flex h-10 items-center justify-center gap-2 rounded-lg border border-[#dfe3ea] px-4 text-sm font-semibold text-[var(--brand-primary)]">Voir les résultats <ArrowRight size={16} /></a>
            </div>
          </section>
        ) : (
          <section className="mt-7 rounded-lg border border-[#e5e7eb] bg-white p-5 text-sm text-slate-500 card-shadow">Aucun enfant n&apos;est lié à ce compte.</section>
        )}

        <section className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {cards.map(({ label, value, change, icon: Icon, color }) => (
            <article key={label} className="rounded-lg border border-[#e5e7eb] bg-white p-5 card-shadow">
              <div className="flex items-start justify-between"><div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-[var(--brand-secondary)]"><Icon size={20} strokeWidth={1.7} /></div><TrendingUp size={16} className="text-slate-300" /></div>
              <p className="mt-5 text-sm text-slate-500">{label}</p>
              <p className={`mt-1 font-display text-2xl font-bold ${color}`}>{value}</p>
              <p className="mt-2 text-xs text-slate-400">{change}</p>
            </article>
          ))}
        </section>

        <section className="mt-5 grid gap-5 lg:grid-cols-[1.35fr_0.65fr]">
          <article className="rounded-lg border border-[#e5e7eb] bg-white p-5 card-shadow">
            <div className="flex items-center justify-between"><div><h2 className="font-display text-xl text-slate-900">Résultats récents</h2><p className="mt-1 text-sm text-slate-500">Période 2 · 2026-2027</p></div><a href="/resultats" className="text-sm font-semibold text-[var(--brand-secondary)]">Voir tout</a></div>
            <div className="mt-5 space-y-3">
              {data.grades.length ? data.grades.map((grade) => (
                <div key={grade.id} className="flex items-center justify-between border-b border-slate-100 pb-3 last:border-0"><div><p className="text-sm font-semibold text-slate-700">{grade.subject.name}</p><p className="mt-0.5 text-xs text-slate-400">{Number(grade.value) >= 75 ? "Très bien" : "À consolider"}</p></div><span className="font-display text-lg font-bold text-[var(--brand-primary)]">{Number(grade.value)} / 100</span></div>
              )) : <p className="py-5 text-sm text-slate-500">Aucun résultat publié pour cette période.</p>}
            </div>
          </article>
          <aside className="relative overflow-hidden rounded-lg border border-[#e5e7eb] bg-white p-5 card-shadow">
            <div className="absolute inset-x-0 top-0 h-1 bg-[#059669]" />
            <h2 className="mt-2 font-display text-xl text-slate-900">Point d&apos;attention</h2>
            <p className="mt-3 text-sm leading-6 text-slate-500">Alain progresse en logique mathématique. Accordez 20 minutes supplémentaires à la pratique des exercices de géométrie cette semaine.</p>
            <a href="/resultats" className="mt-5 flex items-center gap-2 text-sm font-bold text-[#059669]">Voir les détails <ArrowRight size={16} /></a>
          </aside>
        </section>
      </div>
    </AppShell>
  );
}
