"use client";

import { useRef, useState } from "react";

type SchoolClass = { id: string; name: string };
type AttendanceStatus = "PRESENT" | "ABSENT" | "LATE" | "EXCUSED";
type AttendanceEntry = {
  studentId: string;
  status: AttendanceStatus;
  arrivedAt: string;
  leftAt: string;
  justification: string;
};
export type AttendanceData = {
  class: SchoolClass;
  date: string;
  schoolYear: string;
  students: Array<{
    id: string;
    enrollment: string;
    firstName: string;
    lastName: string;
    attendance: {
      status: AttendanceStatus;
      arrivedAt: string | null;
      leftAt: string | null;
      justification: string | null;
    } | null;
  }>;
};

const statuses: Array<{ value: AttendanceStatus; label: string }> = [
  { value: "PRESENT", label: "Présent" },
  { value: "LATE", label: "Retard" },
  { value: "ABSENT", label: "Absent" },
  { value: "EXCUSED", label: "Justifié" },
];

export default function AttendanceManager({
  classes,
  initialDate,
  minDate,
  initialData,
}: {
  classes: SchoolClass[];
  initialDate: string;
  minDate: string;
  initialData: AttendanceData | null;
}) {
  const [classId, setClassId] = useState(initialData?.class.id ?? classes[0]?.id ?? "");
  const [date, setDate] = useState(initialDate);
  const [data, setData] = useState<AttendanceData | null>(initialData);
  const [entries, setEntries] = useState<Record<string, AttendanceEntry>>(() => Object.fromEntries(
    (initialData?.students ?? []).map((student) => [
      student.id,
      {
        studentId: student.id,
        status: student.attendance?.status ?? "PRESENT",
        arrivedAt: student.attendance?.arrivedAt ?? "",
        leftAt: student.attendance?.leftAt ?? "",
        justification: student.attendance?.justification ?? "",
      },
    ]),
  ));
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const requestId = useRef(0);

  async function load(nextClassId = classId, nextDate = date) {
    if (!nextClassId) return;
    const currentRequest = ++requestId.current;
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ classId: nextClassId, date: nextDate });
      const response = await fetch(`/api/ecole/attendance?${params}`);
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Impossible de charger les présences.");
      if (currentRequest !== requestId.current) return;
      setData(result);
      setEntries(Object.fromEntries(result.students.map((student: AttendanceData["students"][number]) => [
        student.id,
        {
          studentId: student.id,
          status: student.attendance?.status ?? "PRESENT",
          arrivedAt: student.attendance?.arrivedAt ?? "",
          leftAt: student.attendance?.leftAt ?? "",
          justification: student.attendance?.justification ?? "",
        },
      ])));
    } catch (cause) {
      if (currentRequest !== requestId.current) return;
      setError(cause instanceof Error ? cause.message : "Impossible de charger les présences.");
      setData(null);
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  }

  function updateEntry(studentId: string, patch: Partial<AttendanceEntry>) {
    setEntries((current) => ({
      ...current,
      [studentId]: { ...current[studentId], ...patch },
    }));
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!data) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/ecole/attendance", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          classId,
          date,
          entries: Object.values(entries).map((entry) => ({
            ...entry,
            arrivedAt: entry.arrivedAt || null,
            leftAt: entry.leftAt || null,
            justification: entry.justification || null,
          })),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Enregistrement impossible.");
      setMessage(`${result.changed} présence(s) enregistrée(s).`);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Enregistrement impossible.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="mt-7 rounded-lg border border-slate-200 bg-white p-5 card-shadow">
      <div className="grid gap-4 sm:grid-cols-[1fr_190px]">
        <label className="text-xs font-semibold text-slate-600">
          Classe
          <select value={classId} onChange={(event) => { const value = event.target.value; setClassId(value); void load(value, date); }} className="mt-2 h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm">
            {classes.map((schoolClass) => <option key={schoolClass.id} value={schoolClass.id}>{schoolClass.name}</option>)}
          </select>
        </label>
        <label className="text-xs font-semibold text-slate-600">
          Date
          <input type="date" value={date} min={minDate} max={initialDate} onChange={(event) => { const value = event.target.value; setDate(value); void load(classId, value); }} className="mt-2 h-11 w-full rounded-lg border border-slate-200 px-3 text-sm" />
        </label>
      </div>

      {error && <div role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700"><p>{error}</p><button type="button" onClick={() => void load()} className="mt-2 font-semibold underline">Réessayer</button></div>}
      {message && <p role="status" className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p>}
      {loading ? <p className="py-10 text-center text-sm text-slate-500">Chargement de la classe…</p>
        : !classes.length ? <p className="py-10 text-center text-sm text-slate-500">Aucune classe n’est configurée pour l’année active.</p>
          : data && !data.students.length ? <p className="py-10 text-center text-sm text-slate-500">Aucun élève inscrit dans cette classe.</p>
            : data && (
              <form onSubmit={save} className="mt-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-slate-500">{data.class.name} · {data.schoolYear} · {data.students.length} élève(s)</p>
                  <button disabled={saving || loading} className="rounded-lg bg-[var(--brand-primary)] px-4 py-2.5 text-sm font-semibold text-[var(--brand-on-primary)] disabled:opacity-50">
                    {saving ? "Enregistrement…" : "Enregistrer les présences"}
                  </button>
                </div>
                <div className="space-y-3">
                  {data.students.map((student) => {
                    const entry = entries[student.id];
                    if (!entry) return null;
                    return (
                      <article key={student.id} className="rounded-lg border border-slate-100 p-4">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div><p className="text-sm font-semibold text-slate-800">{student.firstName} {student.lastName}</p><p className="mt-1 text-xs text-slate-400">{student.enrollment}</p></div>
                          <label className="text-[11px] font-semibold text-slate-500">Statut
                            <select value={entry.status} onChange={(event) => {
                              const status = event.target.value as AttendanceStatus;
                              updateEntry(student.id, {
                                status,
                                arrivedAt: status === "ABSENT" || status === "EXCUSED" ? "" : entry.arrivedAt,
                                leftAt: status === "ABSENT" || status === "EXCUSED" ? "" : entry.leftAt,
                              });
                            }} className="ml-2 h-9 rounded-md border border-slate-200 bg-white px-2 text-xs">
                              {statuses.map((status) => <option key={status.value} value={status.value}>{status.label}</option>)}
                            </select>
                          </label>
                        </div>
                        {entry.status !== "ABSENT" && entry.status !== "EXCUSED" && (
                          <div className="mt-4 grid gap-3 sm:grid-cols-2">
                            <label className="text-[11px] font-semibold text-slate-500">Arrivée
                              <input type="time" value={entry.arrivedAt} onChange={(event) => updateEntry(student.id, { arrivedAt: event.target.value })} className="mt-1 h-10 w-full rounded-md border border-slate-200 px-3 text-sm" />
                            </label>
                            <label className="text-[11px] font-semibold text-slate-500">Départ
                              <input type="time" value={entry.leftAt} onChange={(event) => updateEntry(student.id, { leftAt: event.target.value })} className="mt-1 h-10 w-full rounded-md border border-slate-200 px-3 text-sm" />
                            </label>
                          </div>
                        )}
                        {(entry.status === "ABSENT" || entry.status === "EXCUSED") && (
                          <label className="mt-3 block text-[11px] font-semibold text-slate-500">
                            {entry.status === "EXCUSED" ? "Justificatif (obligatoire)" : "Motif / justificatif (facultatif)"}
                            <input value={entry.justification} onChange={(event) => updateEntry(student.id, { justification: event.target.value })} maxLength={500} className="mt-1 h-10 w-full rounded-md border border-slate-200 px-3 text-sm" />
                          </label>
                        )}
                      </article>
                    );
                  })}
                </div>
              </form>
            )}
    </section>
  );
}
