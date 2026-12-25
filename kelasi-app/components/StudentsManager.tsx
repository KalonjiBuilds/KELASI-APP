"use client";

import { useRef, useState } from "react";

type SchoolClass = { id: string; name: string };
type Student = {
  id: string;
  enrollment: string;
  firstName: string;
  lastName: string;
  birthDate: string | null;
  active: boolean;
  hasStudentAccess: boolean;
  className: string | null;
};
type ActivationCode = { enrollment?: string; code: string; expiresAt: string };
export type StudentsPageData = { students: Student[]; page: number; totalPages: number; total: number; schoolYear: string | null };

export default function StudentsManager({
  classes,
  yearName,
  initialData,
}: {
  classes: SchoolClass[];
  yearName: string | null;
  initialData: StudentsPageData;
}) {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(initialData.page);
  const [data, setData] = useState(initialData);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [codes, setCodes] = useState<ActivationCode[]>([]);
  const [csv, setCsv] = useState("");
  const [preview, setPreview] = useState<{ total: number; valid: number; rows: Array<{ line: number; firstName: string; lastName: string; enrollment: string; className: string }> } | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const requestId = useRef(0);

  async function loadStudents(nextPage: number, nextQuery = query) {
    const currentRequest = ++requestId.current;
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ page: String(nextPage), q: nextQuery });
      const response = await fetch(`/api/ecole/students?${params}`);
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Impossible de charger les élèves.");
      if (currentRequest !== requestId.current) return;
      setData(result);
      setPage(nextPage);
    } catch (cause) {
      if (currentRequest !== requestId.current) return;
      setError(cause instanceof Error ? cause.message : "Impossible de charger les élèves.");
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  }

  async function createStudent(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    setCodes([]);
    setSaving(true);
    try {
      const body = Object.fromEntries(new FormData(event.currentTarget));
      const response = await fetch("/api/ecole/students", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Inscription impossible.");
      setCodes([{ code: result.activationCode, expiresAt: result.expiresAt }]);
      setMessage("Élève inscrit. Remettez le code d’activation à sa famille : il ne sera plus affiché ensuite.");
      formRef.current?.reset();
      await loadStudents(1, query);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Inscription impossible.");
    } finally {
      setSaving(false);
    }
  }

  async function issueActivationCode(studentId: string, enrollment: string) {
    setError("");
    setMessage("");
    setCodes([]);
    try {
      const response = await fetch(`/api/ecole/students/${studentId}/activation`, { method: "POST" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Émission du code impossible.");
      setCodes([{ enrollment, code: result.activationCode, expiresAt: result.expiresAt }]);
      setMessage("Remettez ce nouveau code à la famille ; l’ancien code éventuel a été révoqué.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Émission du code impossible.");
    }
  }

  async function readCsv(file: File | undefined) {
    setPreview(null);
    setCodes([]);
    setError("");
    if (!file) {
      setCsv("");
      return;
    }
    setCsv(await file.text());
  }

  async function importCsv(action: "preview" | "confirm") {
    setError("");
    setMessage("");
    if (action === "preview") setPreview(null);
    setSaving(true);
    try {
      const response = await fetch("/api/ecole/students/import", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action, csv }),
      });
      const result = await response.json();
      if (!response.ok) {
        const errors = Array.isArray(result.errors) ? result.errors.join(" ") : result.error;
        throw new Error(errors ?? "Import impossible.");
      }
      if (action === "preview") {
        setPreview(result);
        setMessage(`${result.valid} élève(s) prêt(s) à être importé(s).`);
      } else {
        setPreview(null);
        setCodes(result.activationCodes.map((item: ActivationCode) => item));
        setMessage(`${result.imported} élève(s) inscrit(s). Copiez et remettez les codes aux familles ; ils ne seront plus affichés ensuite.`);
        await loadStudents(1, query);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Import impossible.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      {error && <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {message && <p role="status" className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{message}</p>}
      {!!codes.length && (
        <section className="rounded-lg border border-amber-200 bg-amber-50 p-4">
          <h2 className="text-sm font-bold text-amber-950">Codes d’activation à remettre</h2>
          <p className="mt-1 text-xs text-amber-800">Ces codes sont affichés une seule fois et expirent après 7 jours.</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {codes.map((item, index) => (
              <div key={`${item.enrollment ?? "student"}-${index}`} className="flex flex-col justify-between gap-1 rounded-md border border-amber-200 bg-white px-3 py-2 sm:flex-row sm:items-center">
                <span className="text-sm font-semibold">{item.enrollment ?? "Nouvel élève"}</span>
                <code className="text-sm font-bold tracking-widest">{item.code}</code>
                <span className="text-xs text-slate-500">Jusqu’au {new Date(item.expiresAt).toLocaleDateString("fr-FR")}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="rounded-lg border border-[#e5e7eb] bg-white p-5 card-shadow">
        <h2 className="font-display text-xl">Inscrire un élève</h2>
        <p className="mt-1 text-sm text-slate-500">Le code d’activation familial est unique et valable 7 jours.</p>
        <form ref={formRef} onSubmit={createStudent} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="text-xs font-semibold text-slate-600">Prénom
            <input required name="firstName" minLength={2} maxLength={60} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal" />
          </label>
          <label className="text-xs font-semibold text-slate-600">Nom
            <input required name="lastName" minLength={2} maxLength={60} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal" />
          </label>
          <label className="text-xs font-semibold text-slate-600">Matricule
            <input required name="enrollment" minLength={3} maxLength={30} pattern="[A-Za-z0-9-]+" className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal" />
          </label>
          <label className="text-xs font-semibold text-slate-600">Classe · {yearName ?? "année active"}
            <select required name="classId" defaultValue="" className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal">
              <option value="" disabled>Choisir une classe</option>
              {classes.map((schoolClass) => <option key={schoolClass.id} value={schoolClass.id}>{schoolClass.name}</option>)}
            </select>
          </label>
          <label className="text-xs font-semibold text-slate-600">Date de naissance (facultative)
            <input name="birthDate" type="date" className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal" />
          </label>
          <div className="flex items-end">
            <button disabled={saving || !classes.length} className="h-10 w-full rounded-lg bg-[var(--brand-primary)] px-4 text-sm font-bold text-[var(--brand-on-primary)] disabled:opacity-50">
              {saving ? "Enregistrement…" : "Inscrire l’élève"}
            </button>
          </div>
        </form>
        {!yearName && <p className="mt-3 text-sm text-amber-700">Configurez une année scolaire active dans Structure scolaire.</p>}
        {!!yearName && !classes.length && <p className="mt-3 text-sm text-amber-700">Créez une classe structurée pour l’année active avant l’inscription.</p>}
      </section>

      <section className="rounded-lg border border-[#e5e7eb] bg-white p-5 card-shadow">
        <h2 className="font-display text-xl">Importer depuis un CSV</h2>
        <p className="mt-1 text-sm text-slate-500">Colonnes requises : prénom, nom, matricule, classe. Limite : 500 élèves et 1 Mo.</p>
        <label className="mt-4 block text-xs font-semibold text-slate-600">Fichier CSV
          <input type="file" accept=".csv,text/csv" onChange={(event) => void readCsv(event.target.files?.[0])} className="mt-1.5 block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-xs file:font-semibold" />
        </label>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" disabled={!csv || saving} onClick={() => void importCsv("preview")} className="h-10 rounded-lg border border-slate-200 px-4 text-sm font-semibold disabled:opacity-50">Prévisualiser et vérifier</button>
          <button type="button" disabled={!preview?.valid || saving} onClick={() => void importCsv("confirm")} className="h-10 rounded-lg bg-[var(--brand-primary)] px-4 text-sm font-bold text-[var(--brand-on-primary)] disabled:opacity-50">
            {saving ? "Traitement…" : `Confirmer l’import (${preview?.valid ?? 0})`}
          </button>
        </div>
        {!!preview && (
          <div className="mt-4 space-y-2">
            <p className="text-sm font-semibold">{preview.total} ligne(s) vérifiée(s), sans erreur.</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {preview.rows.slice(0, 10).map((row) => (
                <p key={row.line} className="rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-600">
                  Ligne {row.line} · {row.firstName} {row.lastName} · {row.enrollment} · {row.className}
                </p>
              ))}
            </div>
            {preview.rows.length > 10 && <p className="text-xs text-slate-500">… et {preview.rows.length - 10} autre(s) élève(s).</p>}
          </div>
        )}
      </section>

      <section className="rounded-lg border border-[#e5e7eb] bg-white p-5 card-shadow">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <h2 className="font-display text-xl">Élèves inscrits</h2>
            <p className="mt-1 text-sm text-slate-500">{data?.total ?? 0} élève(s)</p>
          </div>
          <label className="text-xs font-semibold text-slate-600">Rechercher
            <input value={query} onChange={(event) => { const value = event.target.value; setQuery(value); void loadStudents(1, value); }} placeholder="Nom ou matricule" className="mt-1 block h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal sm:w-64" />
          </label>
        </div>

        {loading && <p className="py-8 text-center text-sm text-slate-500">Chargement des élèves…</p>}
        {!loading && error && (
          <button type="button" onClick={() => void loadStudents(page)} className="mt-4 h-10 rounded-lg border border-slate-200 px-4 text-sm font-semibold">Réessayer</button>
        )}
        {!loading && !error && data?.students.length === 0 && <p className="py-8 text-center text-sm text-slate-500">Aucun élève trouvé.</p>}
        {!loading && !error && !!data?.students.length && (
          <>
            <div className="mt-4 space-y-2 md:hidden">
              {data.students.map((student) => (
                <article key={student.id} className="rounded-lg border border-slate-100 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div><p className="text-sm font-semibold">{student.firstName} {student.lastName}</p><p className="mt-1 text-xs text-slate-500">{student.enrollment} · {student.className ?? "Sans classe active"}</p></div>
                    <span className={`rounded-full px-2 py-1 text-[10px] font-bold ${student.hasStudentAccess ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{student.hasStudentAccess ? "Accès activé" : "Sans accès"}</span>
                  </div>
                  {!student.hasStudentAccess && student.active && <button type="button" onClick={() => void issueActivationCode(student.id, student.enrollment)} className="mt-3 h-9 rounded-lg border border-[var(--brand-primary)] px-3 text-xs font-bold text-[var(--brand-primary)]">Émettre un code</button>}
                </article>
              ))}
            </div>
            <div className="mt-4 hidden overflow-hidden rounded-lg border border-slate-100 md:block">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500"><tr><th className="px-4 py-3">Élève</th><th className="px-4 py-3">Matricule</th><th className="px-4 py-3">Classe</th><th className="px-4 py-3">Accès famille</th><th className="px-4 py-3">Action</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {data.students.map((student) => (
                    <tr key={student.id}>
                      <td className="px-4 py-3 font-semibold">{student.firstName} {student.lastName}</td>
                      <td className="px-4 py-3 text-slate-500">{student.enrollment}</td>
                      <td className="px-4 py-3 text-slate-500">{student.className ?? "—"}</td>
                      <td className="px-4 py-3">{student.hasStudentAccess ? "Activé" : "Non activé"}</td>
                      <td className="px-4 py-3">{!student.hasStudentAccess && student.active && <button type="button" onClick={() => void issueActivationCode(student.id, student.enrollment)} className="text-xs font-bold text-[var(--brand-primary)]">Émettre un code</button>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-4 flex items-center justify-between text-sm">
              <span className="text-slate-500">Page {data.page} / {data.totalPages}</span>
              <div className="flex gap-2">
                <button type="button" disabled={page <= 1} onClick={() => void loadStudents(page - 1)} className="h-9 rounded-lg border border-slate-200 px-3 disabled:opacity-40">Précédent</button>
                <button type="button" disabled={page >= data.totalPages} onClick={() => void loadStudents(page + 1)} className="h-9 rounded-lg border border-slate-200 px-3 disabled:opacity-40">Suivant</button>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
