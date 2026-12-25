"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type CatalogOption = { id: string; code: string; name: string; active: boolean };
type CatalogSection = { id: string; code: string; name: string; active: boolean; options: CatalogOption[] };

export default function AdminCatalogManager({ sections }: { sections: CatalogSection[] }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>, values: Record<string, string | boolean>) {
    event.preventDefault();
    const form = event.currentTarget;
    setError("");
    setMessage("");
    setSaving(true);
    try {
      const response = await fetch("/api/admin/catalogue", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(values),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Modification impossible.");
      form.reset();
      setMessage("Catalogue mis à jour.");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Modification impossible.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      {error && <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {message && <p role="status" className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{message}</p>}

      <section className="rounded-lg border border-[#e5e7eb] bg-white p-5 card-shadow">
        <h2 className="font-display text-xl">Ajouter une section</h2>
        <form onSubmit={(event) => {
          const name = new FormData(event.currentTarget).get("name");
          if (typeof name === "string") void submit(event, { action: "create-section", name });
        }} className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input name="name" required minLength={2} maxLength={120} placeholder="Nom de la section" className="h-11 flex-1 rounded-lg border border-slate-200 px-3" />
          <button disabled={saving} className="h-11 rounded-lg bg-[#12307e] px-5 text-sm font-bold text-white disabled:opacity-60">Ajouter</button>
        </form>
        <p className="mt-3 text-xs leading-5 text-slate-500">Catalogue provisoire, à comparer à la nomenclature officielle du ministère. Les éléments utilisés sont désactivés plutôt que supprimés afin de préserver les classes historiques.</p>
      </section>

      {sections.map((section) => (
        <section key={section.id} className="rounded-lg border border-[#e5e7eb] bg-white p-5 card-shadow">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{section.code}</p>
              <form onSubmit={(event) => {
                const name = new FormData(event.currentTarget).get("name");
                if (typeof name === "string") void submit(event, { action: "rename-section", id: section.id, name });
              }} className="mt-1 flex gap-2">
                <input aria-label="Nom de la section" name="name" required minLength={2} maxLength={120} defaultValue={section.name} className="h-10 min-w-0 flex-1 rounded-lg border border-slate-200 px-3 font-display text-lg" />
                <button disabled={saving} className="rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-600">Renommer</button>
              </form>
            </div>
            <form onSubmit={(event) => void submit(event, { action: "toggle-section", id: section.id, active: !section.active })}>
              <button disabled={saving} className={`rounded-full px-3 py-1.5 text-xs font-bold ${section.active ? "bg-emerald-50 text-[#059669]" : "bg-slate-100 text-slate-500"}`}>
                {section.active ? "Active · Désactiver" : "Désactivée · Activer"}
              </button>
            </form>
          </div>

          <div className="mt-4 divide-y divide-slate-100 border-t border-slate-100">
            {section.options.map((option) => (
              <div key={option.id} className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{option.code}</p>
                  <form onSubmit={(event) => {
                    const name = new FormData(event.currentTarget).get("name");
                    if (typeof name === "string") void submit(event, { action: "rename-option", id: option.id, name });
                  }} className="mt-1 flex gap-2">
                    <input aria-label="Nom de l’option" name="name" required minLength={2} maxLength={120} defaultValue={option.name} className="h-9 min-w-0 flex-1 rounded-lg border border-slate-200 px-3 text-sm" />
                    <button disabled={saving} className="rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-600">Renommer</button>
                  </form>
                </div>
                <form onSubmit={(event) => void submit(event, { action: "toggle-option", id: option.id, active: !option.active })}>
                  <button disabled={saving} className={`text-xs font-semibold ${option.active ? "text-[#059669]" : "text-slate-400"}`}>{option.active ? "Désactiver" : "Activer"}</button>
                </form>
              </div>
            ))}
          </div>

          <form onSubmit={(event) => {
            const name = new FormData(event.currentTarget).get("name");
            if (typeof name === "string") void submit(event, { action: "create-option", sectionId: section.id, name });
          }} className="mt-4 flex flex-col gap-2 border-t border-slate-100 pt-4 sm:flex-row">
            <input name="name" required minLength={2} maxLength={120} placeholder={`Nouvelle option pour « ${section.name} »`} className="h-10 flex-1 rounded-lg border border-slate-200 px-3 text-sm" />
            <button disabled={saving || !section.active} className="h-10 rounded-lg border border-[#12307e] px-4 text-xs font-bold text-[#12307e] disabled:opacity-50">Ajouter une option</button>
          </form>
        </section>
      ))}
      {!sections.length && <p className="rounded-lg border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">Aucune section au catalogue.</p>}
    </div>
  );
}
