"use client";

import AppShellClient from "@/components/AppShellClient";
import { compatibility, fields, type RiasecKey } from "@/lib/orientation";
import { useState } from "react";
import { ArrowRight, Info } from "lucide-react";
import { defaultBranding } from "@/lib/branding";

export default function FieldsPageClient({
  profileName,
  profileRole,
  schoolName,
  schoolLogoUrl,
  primaryColor = defaultBranding.primaryColor,
  secondaryColor = defaultBranding.secondaryColor,
}: {
  profileName: string;
  profileRole: string;
  schoolName?: string | null;
  schoolLogoUrl?: string | null;
  primaryColor?: string;
  secondaryColor?: string;
}) {
  const [results] = useState(() => {
    if (typeof window === "undefined") return fields.map((field) => ({ field, score: 50 })).sort((a, b) => b.score - a.score);
    const riasec = JSON.parse(localStorage.getItem("kelasi-riasec") ?? "{}") as Record<string, number>;
    const skills = JSON.parse(localStorage.getItem("kelasi-skills") ?? "{}") as Record<string, number>;
    const profile = Object.fromEntries(["R", "I", "A", "S", "E", "C"].map((key) => [key, riasec[key] ?? 6]));
    const testProfile = { logique: skills.logique ?? 50, langue: skills.langue ?? 50, mathematiques: skills.mathematiques ?? 50, sciences: skills.sciences ?? 50 };
    return fields.map((field) => ({ field, score: compatibility(profile as Record<RiasecKey, number>, testProfile, field) })).sort((a, b) => b.score - a.score);
  });

  return (
    <AppShellClient
      profileName={profileName}
      profileRole={profileRole}
      schoolName={schoolName}
      schoolLogoUrl={schoolLogoUrl}
      primaryColor={primaryColor}
      secondaryColor={secondaryColor}
    >
      <div className="mx-auto max-w-[1180px] px-4 py-7 sm:px-7">
        <nav className="mb-5 text-xs text-slate-400">Orientation <span className="mx-2">/</span> <span className="text-slate-600">Filières</span></nav>
        <h1 className="font-display text-[32px] text-slate-900">Filières compatibles</h1>
        <p className="mt-2 text-sm text-slate-500">Une aide à l&apos;exploration, pas une prédiction d&apos;admission.</p>

        <article className="mt-6 flex gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600"><Info className="shrink-0 text-[var(--brand-secondary)]" size={18} /><p><strong>Calcul :</strong> 60 % du profil RIASEC + 40 % des résultats aux tests (logique 25 %, langue 15 %, mathématiques 30 %, sciences 30 %). Le pourcentage indique une proximité avec les activités de la filière.</p></article>
        <section className="mt-5 grid gap-4 sm:grid-cols-2">
          {results.map(({ field, score }) => (
            <article key={field.name} className="rounded-lg border border-[#e5e7eb] bg-white p-5 card-shadow"><div className="flex items-start justify-between"><div><h2 className="font-display text-xl">{field.name}</h2><p className="mt-2 text-sm leading-6 text-slate-500">{field.description}</p></div><span className="rounded-full px-3 py-1.5 font-display text-lg font-bold text-[var(--brand-primary)]" style={{ backgroundColor: "color-mix(in srgb, var(--brand-primary) 12%, white)" }}>{score}%</span></div><div className="mt-5 h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-[var(--brand-secondary)]" style={{ width: `${score}%` }} /></div><button className="mt-4 flex items-center gap-2 text-sm font-bold text-[var(--brand-secondary)]">Découvrir cette filière <ArrowRight size={16} /></button></article>
          ))}
        </section>
        <p className="mt-5 text-xs leading-5 text-slate-400">Le résultat ne qualifie jamais l’élève et ne garantit ni admission ni réussite.</p>
      </div>
    </AppShellClient>
  );
}
