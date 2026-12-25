import AppShell from "@/components/AppShell";
import BulletinActions from "@/components/BulletinActions";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";

export const instant = false;

export default async function BulletinsPage({ searchParams }: { searchParams: Promise<{ period?: string }> }) {
  const session = await getSession();
  if (!session) redirect("/login");
  const { period: periodParam } = await searchParams;
  const period = Number(periodParam ?? "2");

  const result = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.school_id', ${session.schoolId ?? ""}, true)`;
    const guardian = session.role === "PARENT"
      ? await tx.guardianStudent.findFirst({ where: { schoolId: session.schoolId ?? "", guardianId: session.id }, include: { student: true } })
      : null;
    if (!guardian) return null;
    const [grades, report] = await Promise.all([
      tx.grade.findMany({
        where: { schoolId: session.schoolId ?? "", studentId: guardian.studentId, period },
        include: { subject: true },
        orderBy: { subject: { name: "asc" } },
      }),
      tx.reportCard.findUnique({
        where: {
          schoolId_studentId_schoolYearId_period: {
            schoolId: session.schoolId ?? "",
            studentId: guardian.studentId,
            schoolYearId: (await tx.schoolYear.findFirst({ where: { schoolId: session.schoolId ?? "", active: true } }))!.id,
            period,
          },
        },
      }),
    ]);
    return { student: guardian.student, grades, report };
  });

  if (!result) {
    return <AppShell><div className="mx-auto max-w-[1180px] px-7 py-10"><h1 className="font-display text-3xl">Bulletins</h1><p className="mt-3 text-sm text-slate-500">Aucun enfant lié à ce compte.</p></div></AppShell>;
  }

  const average = result.grades.length
    ? result.grades.reduce((sum, grade) => sum + Number(grade.value), 0) / result.grades.length
    : 0;

  return (
    <AppShell>
      <div className="mx-auto max-w-[1180px] px-4 py-7 sm:px-7">
        <nav className="mb-5 text-xs text-slate-400 print:hidden">Scolarité <span className="mx-2">/</span> <span className="text-slate-600">Bulletins</span></nav>
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end print:hidden">
          <div><h1 className="font-display text-[32px] text-slate-900">Bulletins scolaires</h1><p className="mt-2 text-sm text-slate-500">Consultez les résultats publiés.</p></div>
          <BulletinActions
            studentName={`${result.student.firstName} ${result.student.lastName}`}
            matricule={result.student.enrollment}
            period={period}
            average={average.toFixed(1)}
            grades={result.grades.map((grade) => ({ subject: grade.subject.name, value: Number(grade.value) }))}
            code={result.report?.verificationCode ?? "NON-PUBLIE"}
          />
        </div>

        <article id="bulletin" className="mx-auto mt-7 max-w-[210mm] rounded-lg border border-slate-200 bg-white p-6 card-shadow sm:p-10 print:mt-0 print:border-0 print:p-12">
          <header className="border-b-2 border-[#12307e] pb-5 text-center">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#12307e]">Institut Mwangaza</p>
            <h2 className="mt-2 font-display text-3xl text-slate-900">Bulletin scolaire</h2>
            <p className="mt-2 text-sm text-slate-500">Année scolaire 2026-2027 · Période {period}</p>
          </header>
          <div className="mt-6 grid grid-cols-2 gap-4 rounded-lg bg-slate-50 p-4 text-sm">
            <p><span className="text-slate-500">Élève :</span> <strong>{result.student.firstName} {result.student.lastName}</strong></p>
            <p><span className="text-slate-500">Matricule :</span> <strong>{result.student.enrollment}</strong></p>
            <p><span className="text-slate-500">Statut :</span> <strong>{result.report?.publishedAt ? "Publié" : "Non publié"}</strong></p>
            <p><span className="text-slate-500">Moyenne :</span> <strong>{average.toFixed(1)} / 100</strong></p>
          </div>
          <table className="mt-7 w-full border-collapse text-sm">
            <thead><tr className="border-b border-slate-300 text-left"><th className="py-3">Matière</th><th className="py-3 text-right">Cote</th><th className="py-3 text-right">Appréciation</th></tr></thead>
            <tbody>
              {result.grades.map((grade) => (
                <tr key={grade.id} className="border-b border-slate-100"><td className="py-3 font-semibold">{grade.subject.name}</td><td className="py-3 text-right">{Number(grade.value)} / 100</td><td className="py-3 text-right text-slate-500">{Number(grade.value) >= 75 ? "Très bien" : "À consolider"}</td></tr>
              ))}
            </tbody>
          </table>
          <footer className="mt-8 flex items-end justify-between border-t border-slate-200 pt-5 text-xs text-slate-500">
            <p>Code de vérification<br /><strong className="text-sm text-slate-700">{result.report?.verificationCode ?? "—"}</strong></p>
            <p>Document scolaire officiel</p>
          </footer>
        </article>
      </div>
    </AppShell>
  );
}
