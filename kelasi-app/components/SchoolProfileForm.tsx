"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { readableTextColor } from "@/lib/branding";

export type SchoolProfileData = {
  name: string;
  logoUrl: string | null;
  motto: string | null;
  address: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  primaryColor: string;
  secondaryColor: string;
};

export default function SchoolProfileForm({ initial }: { initial: SchoolProfileData }) {
  const router = useRouter();
  const [profile, setProfile] = useState(initial);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);

  function update<K extends keyof SchoolProfileData>(key: K, value: SchoolProfileData[K]) {
    setProfile((current) => ({ ...current, [key]: value }));
    setError("");
    setMessage("");
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    setSaving(true);
    try {
      const response = await fetch("/api/ecole/profile", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(profile),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Enregistrement impossible.");
      setMessage("Profil enregistré.");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Enregistrement impossible.");
    } finally {
      setSaving(false);
    }
  }

  const previewStyle = {
    backgroundColor: profile.primaryColor,
    color: readableTextColor(profile.primaryColor),
  };

  return (
    <div className="grid gap-5 xl:grid-cols-[1.2fr_0.8fr]">
      <form onSubmit={save} className="rounded-lg border border-[#e5e7eb] bg-white p-5 card-shadow sm:p-6">
        <h2 className="font-display text-xl">Identité de l’école</h2>
        <p className="mt-1 text-sm text-slate-500">Les changements s’appliquent aux espaces École et Famille, ainsi qu’aux bulletins et reçus.</p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-semibold text-slate-700 sm:col-span-2">Nom de l’école
            <input required minLength={2} maxLength={120} value={profile.name} onChange={(event) => update("name", event.target.value)} className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 px-3 font-normal" />
          </label>
          <label className="text-sm font-semibold text-slate-700 sm:col-span-2">URL du logo
            <input type="url" maxLength={2048} value={profile.logoUrl ?? ""} onChange={(event) => { setLogoFailed(false); update("logoUrl", event.target.value || null); }} placeholder="https://…" className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 px-3 font-normal" />
            <span className="mt-1 block text-xs font-normal text-slate-400">Le logo doit être accessible par une URL HTTP ou HTTPS.</span>
          </label>
          <label className="text-sm font-semibold text-slate-700 sm:col-span-2">Devise
            <input maxLength={160} value={profile.motto ?? ""} onChange={(event) => update("motto", event.target.value || null)} className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 px-3 font-normal" />
          </label>
          <label className="text-sm font-semibold text-slate-700 sm:col-span-2">Adresse
            <input maxLength={240} value={profile.address ?? ""} onChange={(event) => update("address", event.target.value || null)} className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 px-3 font-normal" />
          </label>
          <label className="text-sm font-semibold text-slate-700">E-mail de contact
            <input type="email" value={profile.contactEmail ?? ""} onChange={(event) => update("contactEmail", event.target.value || null)} className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 px-3 font-normal" />
          </label>
          <label className="text-sm font-semibold text-slate-700">Téléphone
            <input type="tel" maxLength={40} value={profile.contactPhone ?? ""} onChange={(event) => update("contactPhone", event.target.value || null)} className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 px-3 font-normal" />
          </label>
          <label className="flex items-center justify-between gap-3 text-sm font-semibold text-slate-700">Couleur principale
            <input type="color" value={profile.primaryColor} onChange={(event) => update("primaryColor", event.target.value)} className="h-10 w-16 rounded border border-slate-200 bg-white p-1" />
          </label>
          <label className="flex items-center justify-between gap-3 text-sm font-semibold text-slate-700">Couleur secondaire
            <input type="color" value={profile.secondaryColor} onChange={(event) => update("secondaryColor", event.target.value)} className="h-10 w-16 rounded border border-slate-200 bg-white p-1" />
          </label>
        </div>
        {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        {message && <p role="status" className="mt-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{message}</p>}
        <div className="mt-6 flex justify-end">
          <button disabled={saving} className="h-11 rounded-lg bg-[var(--brand-primary)] px-5 text-sm font-bold text-[var(--brand-on-primary)] disabled:opacity-60">
            {saving ? "Enregistrement…" : "Enregistrer le profil"}
          </button>
        </div>
      </form>

      <aside className="rounded-lg border border-[#e5e7eb] bg-white p-5 card-shadow sm:p-6">
        <h2 className="font-display text-xl">Aperçu avant enregistrement</h2>
        <p className="mt-1 text-sm text-slate-500">Contraste du texte calculé automatiquement.</p>
        <div className="mt-5 overflow-hidden rounded-lg border border-slate-200">
          <div className="flex items-center gap-3 p-4" style={previewStyle}>
            {profile.logoUrl && !logoFailed ? (
              <Image src={profile.logoUrl} alt={`Logo ${profile.name}`} width={44} height={44} unoptimized onError={() => setLogoFailed(true)} className="h-11 w-11 rounded-lg bg-white object-contain p-1" />
            ) : (
              <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-white/20 font-display text-lg font-bold">{profile.name.slice(0, 1).toUpperCase()}</span>
            )}
            <div className="min-w-0">
              <p className="truncate font-display text-lg font-bold">{profile.name || "Nom de l’école"}</p>
              <p className="mt-0.5 text-xs opacity-80">{profile.motto || "Devise de l’école"}</p>
            </div>
          </div>
          <div className="space-y-3 bg-[#f9fafb] p-4">
            <div className="h-3 w-2/3 rounded bg-slate-200" />
            <div className="h-3 w-full rounded bg-slate-200" />
            <span className="inline-flex rounded-full px-3 py-1 text-xs font-bold" style={{ backgroundColor: profile.secondaryColor, color: readableTextColor(profile.secondaryColor) }}>État informatif</span>
          </div>
        </div>
        <p className="mt-4 text-xs leading-5 text-slate-500">Les couleurs d’alerte et de statut restent fixes pour préserver leur signification.</p>
      </aside>
    </div>
  );
}
