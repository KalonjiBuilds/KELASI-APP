"use client";

import type { School } from "@prisma/client";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { readableTextColor } from "@/lib/branding";

type SchoolRow = Pick<
  School,
  "id" | "name" | "code" | "status" | "logoUrl" | "primaryColor" | "secondaryColor"
>;

const initialPrimary = "#12307e";
const initialSecondary = "#2563eb";

export default function AdminSchoolManager({ schools }: { schools: SchoolRow[] }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [pendingSchool, setPendingSchool] = useState("");
  const [primaryColor, setPrimaryColor] = useState(initialPrimary);
  const [secondaryColor, setSecondaryColor] = useState(initialSecondary);
  const [schoolName, setSchoolName] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [logoFailed, setLogoFailed] = useState(false);

  async function createSchool(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setError("");
    setSaving(true);
    try {
      const form = new FormData(formElement);
      const response = await fetch("/api/admin/schools", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(Object.fromEntries(form)),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Création impossible.");
      formElement.reset();
      setSchoolName("");
      setLogoUrl("");
      setLogoFailed(false);
      setPrimaryColor(initialPrimary);
      setSecondaryColor(initialSecondary);
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Création impossible.");
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus(school: SchoolRow) {
    const status = school.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    if (status === "SUSPENDED" && !window.confirm(`Suspendre ${school.name} ?`)) return;
    setError("");
    setPendingSchool(school.id);
    try {
      const response = await fetch("/api/ecole/school-status", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ schoolId: school.id, status }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Modification impossible.");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Modification impossible.");
    } finally {
      setPendingSchool("");
    }
  }

  return (
    <>
      <section id="ecoles" className="overflow-hidden rounded-lg border border-[#e5e7eb] bg-white card-shadow">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="font-display text-xl">Écoles</h2>
        </div>
        {error && <p role="alert" className="mx-5 mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <div className="divide-y divide-slate-100">
          {schools.map((school) => (
            <div key={school.id} className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center">
              <div className="flex min-w-0 items-center gap-3">
                {school.logoUrl ? (
                  <Image src={school.logoUrl} alt="" width={36} height={36} unoptimized className="h-9 w-9 shrink-0 rounded-lg object-contain" />
                ) : (
                  <span aria-hidden="true" className="h-9 w-9 shrink-0 rounded-lg" style={{ backgroundColor: school.primaryColor }} />
                )}
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{school.name}</p>
                  <p className="mt-1 text-xs text-slate-400">Code {school.code}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 pl-12 sm:pl-0">
                <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${school.status === "ACTIVE" ? "bg-emerald-50 text-[#059669]" : "bg-red-50 text-[#ef4444]"}`}>
                  {school.status === "ACTIVE" ? "Active" : "Suspendue"}
                </span>
                <button
                  type="button"
                  disabled={pendingSchool === school.id}
                  onClick={() => changeStatus(school)}
                  className="h-8 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-[#12307e] disabled:opacity-50"
                >
                  {pendingSchool === school.id ? "..." : school.status === "ACTIVE" ? "Suspendre" : "Activer"}
                </button>
              </div>
            </div>
          ))}
          {!schools.length && <p className="px-5 py-8 text-center text-sm text-slate-500">Aucune école enregistrée.</p>}
        </div>
      </section>

      <section className="rounded-lg border border-[#e5e7eb] bg-white p-5 card-shadow lg:col-span-2">
        <h2 className="font-display text-xl">Créer une école et son premier compte</h2>
        <p className="mt-1 text-sm text-slate-500">Le premier compte aura le rôle Administration de l’école.</p>
        <form onSubmit={createSchool} className="mt-5 grid gap-5 xl:grid-cols-[1fr_1fr_0.8fr]">
          <div className="grid content-start gap-3">
            <label className="text-sm font-semibold text-slate-700">Nom de l’école
              <input name="name" required minLength={2} maxLength={120} value={schoolName} onChange={(event) => setSchoolName(event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 font-normal" />
            </label>
            <label className="text-sm font-semibold text-slate-700">Code unique
              <input name="code" required minLength={2} maxLength={24} pattern="[A-Za-z0-9-]+" className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 font-normal uppercase" />
            </label>
            <label className="text-sm font-semibold text-slate-700">Devise
              <input name="motto" maxLength={160} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 font-normal" />
            </label>
            <label className="text-sm font-semibold text-slate-700">Adresse
              <input name="address" maxLength={240} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 font-normal" />
            </label>
            <label className="text-sm font-semibold text-slate-700">URL du logo
              <input name="logoUrl" type="url" maxLength={2048} value={logoUrl} onChange={(event) => { setLogoFailed(false); setLogoUrl(event.target.value); }} placeholder="https://…" className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 font-normal" />
            </label>
          </div>

          <div className="grid content-start gap-3">
            <label className="text-sm font-semibold text-slate-700">Nom du premier administrateur
              <input name="adminFullName" required minLength={3} maxLength={120} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 font-normal" />
            </label>
            <label className="text-sm font-semibold text-slate-700">E-mail du premier administrateur
              <input name="adminEmail" required type="email" autoComplete="email" className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 font-normal" />
            </label>
            <label className="text-sm font-semibold text-slate-700">Mot de passe provisoire
              <input name="adminPassword" required type="password" autoComplete="new-password" minLength={12} maxLength={128} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 font-normal" />
              <span className="mt-1 block text-xs font-normal text-slate-400">12 caractères minimum.</span>
            </label>
            <label className="text-sm font-semibold text-slate-700">E-mail de contact
              <input name="contactEmail" type="email" autoComplete="email" className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 font-normal" />
            </label>
            <label className="text-sm font-semibold text-slate-700">Téléphone
              <input name="contactPhone" type="tel" autoComplete="tel" maxLength={40} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 font-normal" />
            </label>
          </div>

          <div className="grid content-start gap-4">
            <label className="flex items-center justify-between gap-3 text-sm font-semibold text-slate-700">Couleur principale
              <input name="primaryColor" type="color" required value={primaryColor} onChange={(event) => setPrimaryColor(event.target.value)} className="h-10 w-16 rounded border border-slate-200 bg-white p-1" />
            </label>
            <label className="flex items-center justify-between gap-3 text-sm font-semibold text-slate-700">Couleur secondaire
              <input name="secondaryColor" type="color" required value={secondaryColor} onChange={(event) => setSecondaryColor(event.target.value)} className="h-10 w-16 rounded border border-slate-200 bg-white p-1" />
            </label>
            <div className="rounded-lg border border-slate-200 p-4">
              <p className="mb-3 text-xs font-semibold text-slate-500">Aperçu des couleurs</p>
              <div className="flex items-center gap-3 rounded-lg p-4" style={{ backgroundColor: primaryColor, color: readableTextColor(primaryColor) }}>
                {logoUrl && !logoFailed
                  ? <Image src={logoUrl} alt={`Logo ${schoolName || "de l’école"}`} width={40} height={40} unoptimized onError={() => setLogoFailed(true)} className="h-10 w-10 rounded bg-white object-contain p-1" />
                  : <span aria-hidden="true" className="h-10 w-10 shrink-0 rounded bg-white/20" />}
                <div className="min-w-0">
                  <p className="truncate font-display text-lg font-bold">{schoolName || "Nom de l’école"}</p>
                <p className="mt-1 text-xs opacity-80">Texte ajusté pour le contraste</p>
                </div>
              </div>
              <span className="mt-3 block h-2 rounded-full" style={{ backgroundColor: secondaryColor }} />
            </div>
            <button disabled={saving} className="h-11 rounded-lg bg-[#12307e] px-4 text-sm font-bold text-white disabled:opacity-60">
              {saving ? "Création…" : "Créer l’école"}
            </button>
          </div>
        </form>
      </section>
    </>
  );
}
