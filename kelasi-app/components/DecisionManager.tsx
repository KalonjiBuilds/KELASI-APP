"use client";

import { useRef, useState } from "react";

type SchoolClass = { id: string; name: string };
type Student = { id: string; enrollment: string; firstName: string; lastName: string };
type Decision = {
  id: string;
  type: "ADMITTED" | "POSTPONED" | "EXCLUDED" | "SANCTION";
  reason: string;
  decidedAt: string;
  student: Student;
};
export type DecisionData = {
  classes: SchoolClass[];
  selectedClassId: string | null;
  students: Student[];
  decisions: Decision[];
  schoolYear: string | null;
};

const decisionLabels = {
  ADMITTED: "Admis",
  POSTPONED: "Ajourné",
  EXCLUDED: "Exclu",
  SANCTION: "Sanction",
};

export default function DecisionManager({ initialData }: { initialData: DecisionData }) {
  const [classId, setClassId] = useState(initialData.selectedClassId ?? "");
  const [data, setData] = useState<DecisionData | null>(initialData);
  const [studentId, setStudentId] = useState(initialData.students[0]?.id ?? "");
  const [type, setType] = useState<Decision["type"]>("ADMITTED");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const requestId = useRef(0);

  async function load(nextClassId = classId) {
    const currentRequest = ++requestId.current;
    setLoading(true);
    setError("");
    try {
      const params = nextClassId ? `?classId=${encodeURIComponent(nextClassId)}` : "";
      const response = await fetch(`/api/ecole/decisions${params}`);
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Impossible de charger les décisions.");
      if (currentRequest !== requestId.current) return;
      setData(result);
      if (result.selectedClassId && result.selectedClassId !== nextClassId) setClassId(result.selectedClassId);
      setStudentId((current) => result.students.some((student: Student) => student.id === current) ? current : result.students[0]?.id ?? "");
    } catch (cause) {
      if (currentRequest !== requestId.current) return;
      setError(cause instanceof Error ? cause.message : "Impossible de charger les décisions.");
      setData(null);
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/ecole/decisions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          studentId,
          type,
          reason,
          decidedAt: new Date(`${date}T00:00:00.000Z`).toISOString(),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Enregistrement de la décision impossible.");
      setReason("");
      setMessage("Décision enregistrée et ajoutée à l’historique de l’élève.");
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Enregistrement de la décision impossible.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="mt-7 grid gap-5 xl:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
      <form onSubmit={save} className="h-fit rounded-lg border border-slate-200 bg-white p-5 card-shadow">
        <h2 className="font-display text-xl">Enregistrer une décision</h2>
        <p className="mt-1 text-sm text-slate-500">La décision est saisie par l’école, avec un motif et une date.</p>
        <div className="mt-5 space-y-4">
          <label className="block text-xs font-semibold text-slate-600">Classe
            <select value={classId} onChange={(event) => { const value = event.target.value; setClassId(value); void load(value); }} required className="mt-2 h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm">
              {data?.classes.map((schoolClass) => <option key={schoolClass.id} value={schoolClass.id}>{schoolClass.name}</option>)}
            </select>
          </label>
          <label className="block text-xs font-semibold text-slate-600">Élève
            <select value={studentId} onChange={(event) => setStudentId(event.target.value)} required disabled={!data?.students.length} className="mt-2 h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm">
              {data?.students.map((student) => <option key={student.id} value={student.id}>{student.firstName} {student.lastName} · {student.enrollment}</option>)}
            </select>
          </label>
          <label className="block text-xs font-semibold text-slate-600">Décision
            <select value={type} onChange={(event) => setType(event.target.value as Decision["type"])} className="mt-2 h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm">
              {Object.entries(decisionLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="block text-xs font-semibold text-slate-600">Date
            <input type="date" value={date} onChange={(event) => setDate(event.target.value)} max={new Date().toISOString().slice(0, 10)} required className="mt-2 h-11 w-full rounded-lg border border-slate-200 px-3 text-sm" />
          </label>
          <label className="block text-xs font-semibold text-slate-600">Motif
            <textarea value={reason} onChange={(event) => setReason(event.target.value)} minLength={3} maxLength={500} required rows={4} className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
          </label>
          {error && <div role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700"><p>{error}</p><button type="button" onClick={() => void load()} className="mt-2 font-semibold underline">Réessayer</button></div>}
          {message && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p>}
          <button disabled={saving || !studentId} className="w-full rounded-lg bg-[var(--brand-primary)] px-4 py-3 text-sm font-semibold text-[var(--brand-on-primary)] disabled:opacity-50">
            {saving ? "Enregistrement…" : "Enregistrer la décision"}
          </button>
        </div>
      </form>

      <section className="rounded-lg border border-slate-200 bg-white p-5 card-shadow">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="font-display text-xl">Décisions récentes</h2><p className="mt-1 text-sm text-slate-500">{data?.schoolYear ?? "Année active"}</p></div>
          <button type="button" onClick={() => void load()} disabled={loading} className="text-xs font-semibold text-[var(--brand-primary)]">Actualiser</button>
        </div>
        {loading ? <p className="py-10 text-center text-sm text-slate-500">Chargement…</p>
          : !data?.decisions.length ? <p className="py-10 text-center text-sm text-slate-500">Aucune décision enregistrée pour cette classe.</p>
            : <div className="relative mt-6 ml-2 space-y-6 border-l border-slate-200 pl-6">
              {data.decisions.map((decision) => (
                <article key={decision.id} className="relative">
                  <span className="absolute -left-[31px] top-1 h-3 w-3 rounded-full border-2 border-white bg-[var(--brand-primary)]" />
                  <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
                    <div><h3 className="font-semibold text-slate-800">{decisionLabels[decision.type]} · {decision.student.firstName} {decision.student.lastName}</h3><p className="mt-1 text-sm leading-6 text-slate-500">{decision.reason}</p></div>
                    <time className="shrink-0 text-xs text-slate-400">{new Date(decision.decidedAt).toLocaleDateString("fr-FR")}</time>
                  </div>
                </article>
              ))}
            </div>}
      </section>
    </section>
  );
}
