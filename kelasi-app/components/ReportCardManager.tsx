"use client";

import { useState } from "react";

type SchoolClass = { id: string; name: string };
type ReportCards = {
  class: { id: string; name: string; cycleCode: string | null };
  schoolYear: string;
  period: number;
  canPublish: boolean;
  students: Array<{
    id: string;
    enrollment: string;
    firstName: string;
    lastName: string;
    gradesCount: number;
    average: number | null;
    publishedAt: string | null;
    verificationCode: string | null;
  }>;
};

export default function ReportCardManager({ classes, yearName }: { classes: SchoolClass[]; yearName: string | null }) {
  const [classId, setClassId] = useState(classes[0]?.id ?? "");
  const [period, setPeriod] = useState(1);
  const [data, setData] = useState<ReportCards | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const publishedCount = data?.students.filter((student) => student.publishedAt).length ?? 0;

  async function loadReportCards() {
    if (!classId) return;
    setLoading(true);
    setError("");
    setMessage("");
    try {
      const params = new URLSearchParams({ classId, period: String(period) });
      const response = await fetch(`/api/ecole/report-cards?${params}`);
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Chargement des bulletins impossible.");
      setData(result);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Chargement des bulletins impossible.");
      setData(null);
    } finally {
      setLoading(false);
    }
  }

  async function setPublication(action: "PUBLISH" | "UNPUBLISH") {
    if (!data) return;
    const verb = action === "PUBLISH" ? "publier" : "dépublier";
    if (!window.confirm(`Confirmer : ${verb} les bulletins de ${data.class.name}, période ${period} ?`)) return;
    setLoading(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/ecole/report-cards", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action, classId, period }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Modification de publication impossible.");
      setMessage(action === "PUBLISH" ? `${result.count} bulletin(s) publié(s).` : `${result.count} bulletin(s) dépublié(s).`);
      await loadReportCards();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Modification de publication impossible.");
      setLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      {error && <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {message && <p role="status" className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{message}</p>}
      <section className="rounded-lg border border-[#e5e7eb] bg-white p-5 card-shadow">
        <h2 className="font-display text-xl">Publication par classe</h2>
        <p className="mt-1 text-sm text-slate-500">Les familles ne verront les résultats qu’après publication. Les notes sont verrouillées tant qu’un bulletin reste publié.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_180px_auto]">
          <label className="text-xs font-semibold text-slate-600">Classe · {yearName ?? "année active"}
            <select value={classId} onChange={(event) => { setClassId(event.target.value); setData(null); }} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal">
              <option value="">Choisir une classe</option>
              {classes.map((schoolClass) => <option key={schoolClass.id} value={schoolClass.id}>{schoolClass.name}</option>)}
            </select>
          </label>
          <label className="text-xs font-semibold text-slate-600">Période
            <select value={period} onChange={(event) => { setPeriod(Number(event.target.value)); setData(null); }} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal">
              {[1, 2, 3, 4].map((item) => <option key={item} value={item}>Période {item}</option>)}
            </select>
          </label>
          <div className="flex items-end"><button type="button" disabled={!classId || loading} onClick={() => void loadReportCards()} className="h-10 w-full rounded-lg bg-[var(--brand-primary)] px-4 text-sm font-bold text-[var(--brand-on-primary)] disabled:opacity-50">{loading ? "Chargement…" : "Afficher les bulletins"}</button></div>
        </div>

        {data && (
          <>
            <div className="mt-5 flex flex-col justify-between gap-3 rounded-lg bg-slate-50 p-4 sm:flex-row sm:items-center">
              <div><p className="text-sm font-semibold">{data.class.name} · {data.schoolYear} · période {data.period}</p><p className="mt-1 text-xs text-slate-500">{publishedCount} / {data.students.length} publié(s)</p></div>
              {publishedCount ? (
                <button type="button" disabled={loading} onClick={() => void setPublication("UNPUBLISH")} className="h-10 rounded-lg border border-amber-300 px-4 text-sm font-bold text-amber-800 disabled:opacity-50">Dépublier les bulletins</button>
              ) : (
                <button type="button" disabled={loading || !data.canPublish} onClick={() => void setPublication("PUBLISH")} className="h-10 rounded-lg bg-[var(--brand-primary)] px-4 text-sm font-bold text-[var(--brand-on-primary)] disabled:opacity-50">Publier les bulletins</button>
              )}
            </div>
            {!data.canPublish && !publishedCount && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Chaque élève doit avoir au moins une note ou appréciation pour cette période avant la publication.</p>}
            <div className="mt-4 space-y-2 md:hidden">
              {data.students.map((student) => (
                <article key={student.id} className="rounded-lg border border-slate-100 p-3">
                  <div className="flex items-start justify-between gap-2"><div><p className="text-sm font-semibold">{student.firstName} {student.lastName}</p><p className="mt-1 text-xs text-slate-500">{student.enrollment} · {student.gradesCount} matière(s)</p></div><span className={`rounded-full px-2 py-1 text-[10px] font-bold ${student.publishedAt ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{student.publishedAt ? "Publié" : "Brouillon"}</span></div>
                  {student.average !== null && <p className="mt-2 text-xs text-slate-500">Moyenne : {student.average.toFixed(1)}%</p>}
                  {student.verificationCode && <code className="mt-2 block break-all text-[10px] text-slate-500">{student.verificationCode}</code>}
                </article>
              ))}
            </div>
            <div className="mt-4 hidden overflow-hidden rounded-lg border border-slate-100 md:block">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500"><tr><th className="px-4 py-3">Élève</th><th className="px-4 py-3">Matières</th><th className="px-4 py-3">Moyenne</th><th className="px-4 py-3">État</th><th className="px-4 py-3">Vérification</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {data.students.map((student) => (
                    <tr key={student.id}>
                      <td className="px-4 py-3"><p className="font-semibold">{student.firstName} {student.lastName}</p><p className="text-xs text-slate-500">{student.enrollment}</p></td>
                      <td className="px-4 py-3 text-slate-500">{student.gradesCount}</td>
                      <td className="px-4 py-3">{student.average === null ? "—" : `${student.average.toFixed(1)}%`}</td>
                      <td className="px-4 py-3">{student.publishedAt ? "Publié" : "Brouillon"}</td>
                      <td className="px-4 py-3"><code className="text-xs text-slate-500">{student.verificationCode ?? "—"}</code></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!data.students.length && <p className="mt-4 py-8 text-center text-sm text-slate-500">Aucun élève inscrit dans cette classe.</p>}
          </>
        )}
      </section>
    </div>
  );
}
