import { verifyReportCard } from "@/lib/report-card-verification";

export const instant = false;

export default async function ReportCardVerificationPage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const { code: rawCode } = await searchParams;
  const code = rawCode?.trim().slice(0, 200) ?? "";
  const report = code ? await verifyReportCard(code) : null;

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f9fafb] px-4 py-10">
      <section className="w-full max-w-[520px] rounded-lg border border-slate-200 bg-white p-6 card-shadow sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-500">Kelasi App</p>
        <h1 className="mt-3 font-display text-3xl text-slate-900">Vérification de bulletin</h1>
        {report ? (
          <>
            <p className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">Bulletin authentique et publié.</p>
            <dl className="mt-5 space-y-3 text-sm">
              <div><dt className="text-slate-500">École</dt><dd className="font-semibold">{report.school}</dd></div>
              <div><dt className="text-slate-500">Élève</dt><dd className="font-semibold">{report.student}</dd></div>
              <div><dt className="text-slate-500">Matricule</dt><dd className="font-semibold">{report.enrollment}</dd></div>
              <div><dt className="text-slate-500">Année scolaire · période</dt><dd className="font-semibold">{report.schoolYear} · {report.period}</dd></div>
              <div><dt className="text-slate-500">Publié le</dt><dd className="font-semibold">{new Date(report.publishedAt).toLocaleDateString("fr-FR")}</dd></div>
            </dl>
          </>
        ) : (
          <p role="status" className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
            {code ? "Ce code ne correspond à aucun bulletin publié." : "Ajoutez le code de vérification présent sur le bulletin."}
          </p>
        )}
        <form action="/verification" className="mt-6">
          <label className="text-xs font-semibold text-slate-600">Code de vérification
            <input name="code" defaultValue={code} maxLength={200} required className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm font-normal" />
          </label>
          <button className="mt-3 h-10 rounded-lg bg-[#12307e] px-4 text-sm font-bold text-white">Vérifier le code</button>
        </form>
        <p className="mt-6 text-center text-xs text-slate-400">Propulsé par Kelasi</p>
      </section>
    </main>
  );
}
