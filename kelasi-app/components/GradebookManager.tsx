"use client";

import { useState } from "react";

type SchoolClass = { id: string; name: string; cycleCode: string | null };
type Course = { id: string; name: string; maxPoints: number };
type StudentGrade = { value: number | null; appreciation: string | null; updatedAt: string };
type Gradebook = {
  class: { id: string; name: string; cycleCode: string };
  schoolYear: string;
  period: number;
  subjects: Course[];
  students: Array<{
    id: string;
    enrollment: string;
    firstName: string;
    lastName: string;
    grades: Record<string, StudentGrade>;
  }>;
};

const appreciationOptions = [
  ["ACQUIS", "Acquis"],
  ["EN_COURS", "En cours d’acquisition"],
  ["A_RENFORCER", "À renforcer"],
];

export default function GradebookManager({
  classes,
  yearName,
  canManageCourses,
}: {
  classes: SchoolClass[];
  yearName: string | null;
  canManageCourses: boolean;
}) {
  const [classId, setClassId] = useState(classes[0]?.id ?? "");
  const [period, setPeriod] = useState(1);
  const [data, setData] = useState<Gradebook | null>(null);
  const [subjectId, setSubjectId] = useState("");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [courseName, setCourseName] = useState("");
  const [maxPoints, setMaxPoints] = useState("100");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const selectedSubject = data?.subjects.find((subject) => subject.id === subjectId);
  const isKindergarten = data?.class.cycleCode === "MATERNELLE";

  async function loadGrid(nextClassId = classId, nextPeriod = period, nextSubjectId = subjectId) {
    if (!nextClassId) return;
    setLoading(true);
    setError("");
    setMessage("");
    try {
      const params = new URLSearchParams({ classId: nextClassId, period: String(nextPeriod) });
      const response = await fetch(`/api/ecole/grades?${params}`);
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Chargement des notes impossible.");
      const initialSubjectId = result.subjects.some((subject: Course) => subject.id === nextSubjectId)
        ? nextSubjectId
        : result.subjects[0]?.id ?? "";
      setData(result);
      setSubjectId(initialSubjectId);
      setDrafts(Object.fromEntries(result.students.map((student: Gradebook["students"][number]) => {
        const grade = student.grades[initialSubjectId];
        return [student.id, isAppreciation(grade?.appreciation) ? grade.appreciation : grade?.value?.toString() ?? ""];
      })));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Chargement des notes impossible.");
      setData(null);
    } finally {
      setLoading(false);
    }
  }

  function chooseSubject(id: string) {
    setSubjectId(id);
    setDrafts(Object.fromEntries((data?.students ?? []).map((student) => {
      const grade = student.grades[id];
      return [student.id, isAppreciation(grade?.appreciation) ? grade.appreciation : grade?.value?.toString() ?? ""];
    })));
  }

  async function createCourse(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/ecole/subjects", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: courseName, maxPoints: Number(maxPoints) }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Création du cours impossible.");
      setCourseName("");
      setMaxPoints("100");
      setMessage("Cours ajouté au catalogue de l’école.");
      await loadGrid(classId, period, result.subject.id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Création du cours impossible.");
      setLoading(false);
    }
  }

  async function saveGrades(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!data || !subjectId) return;
    setLoading(true);
    setError("");
    setMessage("");
    try {
      const entries = data.students
        .filter((student) => drafts[student.id] !== "")
        .map((student) => isKindergarten
          ? { studentId: student.id, appreciation: drafts[student.id] }
          : { studentId: student.id, value: Number(drafts[student.id]) });
      if (!entries.length) throw new Error("Saisissez au moins une note ou appréciation.");
      const response = await fetch("/api/ecole/grades", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ classId, subjectId, period, entries }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Enregistrement des notes impossible.");
      setMessage(`${result.changed} modification(s) enregistrée(s). L’historique des changements est conservé.`);
      await loadGrid(classId, period, subjectId);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Enregistrement des notes impossible.");
      setLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      {error && <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {message && <p role="status" className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{message}</p>}

      {canManageCourses && (
        <section className="rounded-lg border border-[#e5e7eb] bg-white p-5 card-shadow">
          <h2 className="font-display text-xl">Cours de l’école</h2>
          <p className="mt-1 text-sm text-slate-500">Définissez chaque cours et son maximum de points. Le catalogue est commun aux classes.</p>
          <form onSubmit={createCourse} className="mt-4 grid gap-3 sm:grid-cols-[1fr_180px_auto]">
          <label className="text-xs font-semibold text-slate-600">Nom du cours
            <input required minLength={2} maxLength={80} value={courseName} onChange={(event) => setCourseName(event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal" />
          </label>
          <label className="text-xs font-semibold text-slate-600">Maximum de points
            <input required type="number" min="0.01" max="10000" step="0.01" value={maxPoints} onChange={(event) => setMaxPoints(event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal" />
          </label>
          <div className="flex items-end"><button disabled={loading} className="h-10 w-full rounded-lg border border-[var(--brand-primary)] px-4 text-sm font-bold text-[var(--brand-primary)] disabled:opacity-50">Ajouter un cours</button></div>
          </form>
        </section>
      )}

      <section className="rounded-lg border border-[#e5e7eb] bg-white p-5 card-shadow">
        <h2 className="font-display text-xl">Grille de saisie</h2>
        <p className="mt-1 text-sm text-slate-500">Les modifications sont enregistrées avec leur auteur, leur date et leur ancienne valeur.</p>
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
          <div className="flex items-end"><button type="button" disabled={!classId || loading} onClick={() => void loadGrid()} className="h-10 w-full rounded-lg bg-[var(--brand-primary)] px-4 text-sm font-bold text-[var(--brand-on-primary)] disabled:opacity-50">{loading ? "Chargement…" : "Charger la grille"}</button></div>
        </div>

        {data && !data.subjects.length && <p className="mt-5 rounded-lg bg-amber-50 p-4 text-sm text-amber-800">Ajoutez d’abord les cours de l’école pour pouvoir saisir les résultats.</p>}
        {data && !!data.subjects.length && (
          <>
            <label className="mt-5 block max-w-md text-xs font-semibold text-slate-600">Cours
              <select value={subjectId} onChange={(event) => chooseSubject(event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal">
                {data.subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.name}{isKindergarten ? "" : ` · / ${subject.maxPoints}`}</option>)}
              </select>
            </label>
            {!data.students.length ? (
              <p className="mt-5 rounded-lg bg-slate-50 p-5 text-center text-sm text-slate-500">Aucun élève inscrit dans cette classe pour l’année active.</p>
            ) : (
              <form onSubmit={saveGrades} className="mt-5">
                <div className="space-y-2 md:hidden">
                  {data.students.map((student) => (
                    <label key={student.id} className="block rounded-lg border border-slate-100 p-3">
                      <span className="block text-sm font-semibold">{student.firstName} {student.lastName}</span>
                      <span className="mt-0.5 block text-xs text-slate-500">{student.enrollment}</span>
                      {isKindergarten ? (
                        <select value={drafts[student.id] ?? ""} onChange={(event) => setDrafts((current) => ({ ...current, [student.id]: event.target.value }))} className="mt-2 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm">
                          <option value="">Choisir une appréciation</option>
                          {appreciationOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                        </select>
                      ) : (
                        <div className="mt-2 flex items-center gap-2">
                          <input type="number" min="0" max={selectedSubject?.maxPoints} step="0.01" value={drafts[student.id] ?? ""} onChange={(event) => setDrafts((current) => ({ ...current, [student.id]: event.target.value }))} aria-label={`Note de ${student.firstName} ${student.lastName}`} className="h-10 min-w-0 flex-1 rounded-lg border border-slate-200 px-3 text-sm" />
                          <span className="text-xs text-slate-500">/ {selectedSubject?.maxPoints}</span>
                        </div>
                      )}
                    </label>
                  ))}
                </div>
                <div className="hidden overflow-hidden rounded-lg border border-slate-100 md:block">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-xs text-slate-500"><tr><th className="px-4 py-3">Élève</th><th className="px-4 py-3">Matricule</th><th className="px-4 py-3">{isKindergarten ? "Appréciation" : `Note / ${selectedSubject?.maxPoints ?? ""}`}</th><th className="px-4 py-3">Dernière saisie</th></tr></thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.students.map((student) => {
                        const grade = student.grades[subjectId];
                        return (
                          <tr key={student.id}>
                            <td className="px-4 py-3 font-semibold">{student.firstName} {student.lastName}</td>
                            <td className="px-4 py-3 text-slate-500">{student.enrollment}</td>
                            <td className="px-4 py-2">
                              {isKindergarten ? (
                                <select value={drafts[student.id] ?? ""} onChange={(event) => setDrafts((current) => ({ ...current, [student.id]: event.target.value }))} className="h-9 w-full max-w-[280px] rounded-lg border border-slate-200 px-2 text-sm">
                                  <option value="">Choisir une appréciation</option>
                                  {appreciationOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                                </select>
                              ) : (
                                <div className="flex items-center gap-2"><input type="number" min="0" max={selectedSubject?.maxPoints} step="0.01" value={drafts[student.id] ?? ""} onChange={(event) => setDrafts((current) => ({ ...current, [student.id]: event.target.value }))} aria-label={`Note de ${student.firstName} ${student.lastName}`} className="h-9 w-28 rounded-lg border border-slate-200 px-2" /><span className="text-xs text-slate-500">/ {selectedSubject?.maxPoints}</span></div>
                              )}
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-500">{grade ? new Date(grade.updatedAt).toLocaleString("fr-FR") : "—"}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <div className="mt-4 flex justify-end"><button disabled={loading || !subjectId} className="h-11 rounded-lg bg-[var(--brand-primary)] px-5 text-sm font-bold text-[var(--brand-on-primary)] disabled:opacity-50">{loading ? "Enregistrement…" : "Enregistrer les saisies"}</button></div>
              </form>
            )}
          </>
        )}
      </section>
    </div>
  );
}

function isAppreciation(value: string | null | undefined): value is "ACQUIS" | "EN_COURS" | "A_RENFORCER" {
  return value === "ACQUIS" || value === "EN_COURS" || value === "A_RENFORCER";
}
