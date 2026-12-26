import AppShell from "@/components/AppShell";
import BulletinActions from "@/components/BulletinActions";
import { averageGradePercentage, appreciationLabels, gradePercentage } from "@/lib/grade-calculations";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import Image from "next/image";

export const instant = false;

export default async function BulletinsPage({ searchParams }: { searchParams: Promise<{ period?: string }> }) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!["PARENT", "STUDENT"].includes(session.role)) redirect("/dashboard");
  if (!session.schoolId) redirect("/dashboard");
  const { period: periodParam } = await searchParams;
  const parsedPeriod = Number.parseInt(periodParam ?? "1", 10);
  const period = Number.isFinite(parsedPeriod) ? Math.min(4, Math.max(1, parsedPeriod)) : 1;

  const result = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.school_id', ${session.schoolId!}, true)`;
    const student = session.role === "PARENT"
      ? (await tx.guardianStudent.findFirst({
        where: { schoolId: session.schoolId!, guardianId: session.id },
        orderBy: { studentId: "asc" },
        include: { student: true },
      }))?.student ?? null
      : await tx.student.findFirst({ where: { schoolId: session.schoolId!, userId: session.id } });
    const [year, school] = await Promise.all([
      tx.schoolYear.findFirst({ where: { schoolId: session.schoolId!, active: true }, select: { id: true, name: true } }),
      tx.school.findUnique({
        where: { id: session.schoolId! },
        select: { name: true, code: true, logoUrl: true, motto: true, address: true, primaryColor: true, secondaryColor: true },
      }),
    ]);
    if (!student || !year || !school) return { student, year, school, enrollment: null, report: null, grades: [] };
    const enrollment = await tx.enrollment.findFirst({
      where: { schoolId: session.schoolId!, schoolYearId: year.id, studentId: student.id },
      include: {
        class: {
          select: {
            name: true,
            promotion: { select: { name: true, cycle: { select: { code: true, name: true } } } },
            option: { select: { name: true } },
          },
        },
      },
    });
    const report = await tx.reportCard.findUnique({
      where: {
        schoolId_studentId_schoolYearId_period: {
          schoolId: session.schoolId!,
          studentId: student.id,
          schoolYearId: year.id,
          period,
        },
      },
    });
    const grades = report?.publishedAt
      ? await tx.grade.findMany({
        where: { schoolId: session.schoolId!, studentId: student.id, schoolYearId: year.id, period },
        include: { subject: { select: { name: true, maxPoints: true } } },
        orderBy: { subject: { name: "asc" } },
      })
      : [];
    return { student, year, school, enrollment, report: report?.publishedAt ? report : null, grades };
  });

  if (!result.student || !result.school) {
    return <AppShell><div className="mx-auto max-w-[1180px] px-4 py-10 sm:px-7"><h1 className="font-display text-3xl">Bulletins</h1><p className="mt-3 text-sm text-slate-500">Aucun élève n’est lié à ce compte.</p></div></AppShell>;
  }
  if (!result.year) {
    return <AppShell><div className="mx-auto max-w-[1180px] px-4 py-10 sm:px-7"><h1 className="font-display text-3xl">Bulletins</h1><p className="mt-3 text-sm text-slate-500">Aucune année scolaire active.</p></div></AppShell>;
  }
  const average = averageGradePercentage(result.grades.map((grade) => ({
    value: grade.value === null ? null : Number(grade.value),
    maxPoints: Number(grade.subject.maxPoints),
  })));
  const verificationUrl = result.report
    ? `/verification?code=${encodeURIComponent(result.report.verificationCode)}`
    : "";

  return (
    <AppShell>
      <div className="mx-auto max-w-[1180px] px-4 py-7 sm:px-7">
        <nav className="mb-5 text-xs text-slate-400 print:hidden">Scolarité <span className="mx-2">/</span> <span className="text-slate-600">Bulletins</span></nav>
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end print:hidden">
          <div><h1 className="font-display text-[32px] text-slate-900">Bulletins scolaires</h1><p className="mt-2 text-sm text-slate-500">{result.student.firstName} {result.student.lastName} · {result.year.name}</p></div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-lg border border-slate-200 bg-white p-1">
              {[1, 2, 3, 4].map((item) => <a key={item} href={`/bulletins?period=${item}`} className={`rounded-md px-3 py-2 text-xs font-semibold ${period === item ? "bg-slate-100 text-[var(--brand-primary)]" : "text-slate-500"}`}>P{item}</a>)}
            </div>
            {result.report && (
              <BulletinActions
                studentName={`${result.student.firstName} ${result.student.lastName}`}
                matricule={result.student.enrollment}
                period={period}
                schoolYear={result.year.name}
                average={average === null ? "Appréciations" : `${average.toFixed(1)}%`}
                grades={result.grades.map((grade) => ({
                  subject: grade.subject.name,
                  value: grade.value === null ? null : Number(grade.value),
                  maxPoints: Number(grade.subject.maxPoints),
                  appreciation: grade.appreciation,
                }))}
                code={result.report.verificationCode}
                schoolName={result.school.name}
                schoolCode={result.school.code}
                schoolAddress={result.school.address}
                className={result.enrollment?.class.name ?? ""}
                logoUrl={result.school.logoUrl}
                primaryColor={result.school.primaryColor}
              />
            )}
          </div>
        </div>

        {!result.report ? (
          <section className="mx-auto mt-7 max-w-[210mm] rounded-lg border border-slate-200 bg-white p-8 text-center card-shadow">
            <h2 className="font-display text-xl">Bulletin non publié</h2>
            <p className="mt-2 text-sm text-slate-500">L’école n’a pas encore publié le bulletin de cette période.</p>
          </section>
        ) : (
          <article id="bulletin" className="mx-auto mt-7 max-w-[210mm] rounded-lg border border-slate-300 bg-white p-5 text-[8.5pt] text-black card-shadow sm:p-8 print:mt-0 print:rounded-none print:border-0 print:p-[7mm]">
            <header className="grid grid-cols-[22mm_1fr_22mm] items-center text-center">
              <div className="flex h-16 w-20 items-center justify-center justify-self-start overflow-hidden border border-dashed border-slate-400">
                {result.school.logoUrl
                  ? <Image src={result.school.logoUrl} alt={`Logo ${result.school.name}`} width={72} height={72} unoptimized className="h-full w-full object-contain p-1" />
                  : <span className="text-[7pt] font-bold">ÉCOLE</span>}
              </div>
              <div className="font-bold">
                <p>RÉPUBLIQUE DÉMOCRATIQUE DU CONGO</p>
                <p className="mt-1">MINISTÈRE DE L’ENSEIGNEMENT PRIMAIRE, SECONDAIRE ET TECHNIQUE</p>
                {result.school.motto && <p className="mt-1 text-[7pt] font-normal">{result.school.motto}</p>}
              </div>
              <div className="relative h-16 w-16 justify-self-end rounded-full border-2 border-slate-700 text-[6pt] leading-tight">
                <span className="absolute inset-2 flex items-center justify-center text-center font-bold">RDC</span>
              </div>
            </header>

            <div className="mt-3 border border-black border-b-0 px-2 py-1 font-bold">
              N° ID <span className="ml-2">{result.report.verificationCode}</span>
            </div>
            <div className="border border-black border-b-0 px-2 py-1 font-bold">
              ÉCOLE : {result.school.name} · CODE : {result.school.code}
            </div>
            <div className="grid grid-cols-2 border border-black border-b-0">
              <div className="border-r border-black px-2 py-1.5">
                <p>VILLE / TERRITOIRE : <span className="font-bold">{result.school.address ?? "—"}</span></p>
                <p className="mt-1">ÉCOLE : <span className="font-bold">{result.school.name}</span></p>
                <p className="mt-1">CODE : <span className="font-bold">{result.school.code}</span></p>
              </div>
              <div className="px-2 py-1.5">
                <p>ÉLÈVE : <span className="font-bold">{result.student.firstName} {result.student.lastName}</span></p>
                <p className="mt-1">NÉ(E) LE : <span className="font-bold">{result.student.birthDate ? result.student.birthDate.toLocaleDateString("fr-CD") : "—"}</span></p>
                <p className="mt-1">CLASSE : <span className="font-bold">{result.enrollment?.class.name ?? "—"}</span></p>
                <p className="mt-1">N° PERMANENT : <span className="font-bold">{result.student.enrollment}</span></p>
              </div>
            </div>
            <div className="border border-black py-1 text-center font-bold">
              {result.enrollment?.class.promotion?.cycle.code === "CTEB"
                ? <>BULLETIN DE LA 7<sup>ème</sup> ANNÉE CYCLE TERMINAL DE L’ÉDUCATION DE BASE (CTEB)</>
                : "BULLETIN SCOLAIRE"}
              {" "}· ANNÉE SCOLAIRE {result.year.name} · PÉRIODE {period}
            </div>

            <table className="w-full table-fixed border-collapse text-[7.5pt]">
              <thead>
                <tr>
                  <th rowSpan={2} className="w-[42mm] border border-black px-1 py-1 text-left">BRANCHE</th>
                  <th colSpan={4} className="border border-black px-1 py-1">PÉRIODE {period}</th>
                  <th rowSpan={2} className="w-[15mm] border border-black px-1 py-1">POURCENTAGE</th>
                </tr>
                <tr>
                  <th className="border border-black px-1 py-1">PTS</th>
                  <th className="border border-black px-1 py-1">MAX</th>
                  <th className="border border-black px-1 py-1">EXAMEN</th>
                  <th className="border border-black px-1 py-1">TOTAL</th>
                </tr>
              </thead>
              <tbody>
                {result.grades.map((grade) => (
                  <tr key={grade.id}>
                    <td className="border border-black px-1 py-1 text-left font-bold">{grade.subject.name}</td>
                    <td className="border border-black px-1 py-1 text-center">{grade.value === null ? "—" : Number(grade.value).toFixed(1)}</td>
                    <td className="border border-black px-1 py-1 text-center">{Number(grade.subject.maxPoints).toFixed(0)}</td>
                    <td className="border border-black px-1 py-1 text-center">—</td>
                    <td className="border border-black px-1 py-1 text-center">{grade.value === null ? "—" : Number(grade.value).toFixed(1)}</td>
                    <td className="border border-black px-1 py-1 text-center">
                      {grade.value === null
                        ? appreciationLabels[grade.appreciation as keyof typeof appreciationLabels] ?? "Appréciation"
                        : `${gradePercentage({ value: Number(grade.value), maxPoints: Number(grade.subject.maxPoints) })?.toFixed(1)}%`}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="font-bold">
                  <td className="border border-black px-1 py-1 text-left">MOYENNE GÉNÉRALE</td>
                  <td colSpan={4} className="border border-black px-1 py-1 text-center">{average === null ? "Appréciations" : `${average.toFixed(1)}%`}</td>
                  <td className="border border-black px-1 py-1 text-center">{average === null ? "—" : `${average.toFixed(1)}%`}</td>
                </tr>
              </tfoot>
            </table>

            <div className="mt-2 border border-black px-2 py-2">
              <p>Décision : <strong>{average !== null && average >= 50 ? "Passe" : "À examiner"}</strong></p>
              <p className="mt-1">Application : ............................................................ &nbsp; Conduite : ............................................................</p>
              <p className="mt-1">Fait à ................................ le .... / .... / 20....</p>
            </div>
            <footer className="mt-3 grid grid-cols-3 text-center text-[7pt]">
              <div>Signature de l’élève</div>
              <div>Sceau de l’école</div>
              <div>Le Chef d’Établissement<br /><br />Nom et signature</div>
            </footer>
            <p className="mt-3 text-[6.5pt]">
              Note importante : Le Bulletin est sans valeur s’il est raturé ou surchargé.
              <span className="float-right font-bold">Code de vérification : {result.report.verificationCode}</span>
            </p>
            <a href={verificationUrl} className="mt-2 inline-block text-[7pt] font-bold text-[var(--brand-primary)] print:hidden">Vérifier ce bulletin</a>
          </article>
        )}
      </div>
    </AppShell>
  );
}
