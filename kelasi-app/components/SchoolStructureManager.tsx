"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

type Promotion = { id: string; code: string; name: string; sortOrder: number };
type Cycle = { id: string; code: string; name: string; promotions: Promotion[] };
type CatalogOption = { id: string; name: string; active: boolean };
type Section = { id: string; name: string; active: boolean; options: CatalogOption[] };
type SchoolYear = { name: string; startDate: string; endDate: string };
type SchoolClass = {
  id: string;
  name: string;
  promotion: { name: string; cycle: { name: string } } | null;
  option: { name: string; section: { name: string } } | null;
  subdivision: string | null;
};

function toggle(values: string[], value: string) {
  return values.includes(value) ? values.filter((item) => item !== value) : [...values, value];
}

export default function SchoolStructureManager({
  cycles,
  sections,
  initialCycleIds,
  initialPromotionIds,
  initialSectionIds,
  initialOptionIds,
  initialYear,
  classes,
}: {
  cycles: Cycle[];
  sections: Section[];
  initialCycleIds: string[];
  initialPromotionIds: string[];
  initialSectionIds: string[];
  initialOptionIds: string[];
  initialYear: SchoolYear;
  classes: SchoolClass[];
}) {
  const router = useRouter();
  const [enabledCycleIds, setEnabledCycleIds] = useState(initialCycleIds);
  const [enabledPromotionIds, setEnabledPromotionIds] = useState(initialPromotionIds);
  const [enabledSectionIds, setEnabledSectionIds] = useState(initialSectionIds);
  const [enabledOptionIds, setEnabledOptionIds] = useState(initialOptionIds);
  const [year, setYear] = useState(initialYear);
  const [promotionId, setPromotionId] = useState(initialPromotionIds[0] ?? "");
  const [optionId, setOptionId] = useState("");
  const [subdivision, setSubdivision] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  const promotions = useMemo(
    () => cycles.flatMap((cycle) => cycle.promotions.filter((promotion) => enabledPromotionIds.includes(promotion.id) && enabledCycleIds.includes(cycle.id)).map((promotion) => ({ ...promotion, cycleCode: cycle.code, cycleName: cycle.name }))),
    [cycles, enabledCycleIds, enabledPromotionIds],
  );
  const selectedPromotion = promotions.find((promotion) => promotion.id === promotionId);
  const needsOption = selectedPromotion?.cycleCode === "HUMANITES";
  const options = sections
    .filter((section) => section.active && enabledSectionIds.includes(section.id))
    .flatMap((section) => section.options.filter((option) => option.active && enabledOptionIds.includes(option.id)).map((option) => ({ ...option, sectionName: section.name })));

  async function send(path: string, body: Record<string, unknown>, successMessage: string) {
    setError("");
    setMessage("");
    setSaving(true);
    try {
      const response = await fetch(path, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Enregistrement impossible.");
      setMessage(successMessage);
      router.refresh();
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Enregistrement impossible.");
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function saveStructure(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await send("/api/ecole/structure", {
      enabledCycleIds,
      enabledPromotionIds,
      enabledSectionIds,
      enabledOptionIds,
      schoolYear: year,
    }, "Structure et année scolaire enregistrées.");
  }

  async function createClass(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const succeeded = await send("/api/ecole/classes", {
      promotionId,
      optionId: needsOption ? optionId : null,
      subdivision: subdivision.trim() || null,
    }, "Classe créée pour l’année scolaire active.");
    if (succeeded) {
      setSubdivision("");
      setOptionId("");
    }
  }

  return (
    <div className="space-y-5">
      {error && <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {message && <p role="status" className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{message}</p>}

      <form onSubmit={saveStructure} className="rounded-lg border border-[#e5e7eb] bg-white p-5 card-shadow">
        <h2 className="font-display text-xl">Année scolaire active</h2>
        <p className="mt-1 text-sm text-slate-500">Une seule année est active à la fois ; les classes et inscriptions précédentes restent conservées.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <label className="text-xs font-semibold text-slate-600">Libellé
            <input required value={year.name} onChange={(event) => setYear((current) => ({ ...current, name: event.target.value }))} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal" />
          </label>
          <label className="text-xs font-semibold text-slate-600">Début
            <input required type="date" value={year.startDate} onChange={(event) => setYear((current) => ({ ...current, startDate: event.target.value }))} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal" />
          </label>
          <label className="text-xs font-semibold text-slate-600">Fin
            <input required type="date" value={year.endDate} onChange={(event) => setYear((current) => ({ ...current, endDate: event.target.value }))} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal" />
          </label>
        </div>

        <div className="mt-6 grid gap-5 xl:grid-cols-2">
          <div>
            <h3 className="font-semibold">Cycles et promotions organisés</h3>
            <div className="mt-3 space-y-3">
              {cycles.map((cycle) => {
                const cycleEnabled = enabledCycleIds.includes(cycle.id);
                return (
                  <fieldset key={cycle.id} className="rounded-lg border border-slate-200 p-3">
                    <label className="flex items-center gap-2 text-sm font-bold">
                      <input type="checkbox" checked={cycleEnabled} onChange={() => {
                        setEnabledCycleIds((current) => toggle(current, cycle.id));
                        if (cycleEnabled) setEnabledPromotionIds((current) => current.filter((id) => !cycle.promotions.some((promotion) => promotion.id === id)));
                      }} />
                      {cycle.name}
                    </label>
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2 pl-6">
                      {cycle.promotions.map((promotion) => (
                        <label key={promotion.id} className={`flex items-center gap-1.5 text-xs ${cycleEnabled ? "text-slate-600" : "text-slate-300"}`}>
                          <input type="checkbox" disabled={!cycleEnabled} checked={enabledPromotionIds.includes(promotion.id)} onChange={() => setEnabledPromotionIds((current) => toggle(current, promotion.id))} />
                          {promotion.name}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                );
              })}
            </div>
          </div>

          <div>
            <h3 className="font-semibold">Sections et options organisées</h3>
            <div className="mt-3 max-h-[360px] space-y-3 overflow-y-auto pr-1">
              {sections.map((section) => {
                const sectionEnabled = enabledSectionIds.includes(section.id);
                return (
                  <fieldset key={section.id} className="rounded-lg border border-slate-200 p-3">
                    <label className={`flex items-center gap-2 text-sm font-bold ${section.active ? "" : "text-slate-300"}`}>
                      <input type="checkbox" disabled={!section.active} checked={sectionEnabled} onChange={() => {
                        setEnabledSectionIds((current) => toggle(current, section.id));
                        if (sectionEnabled) setEnabledOptionIds((current) => current.filter((id) => !section.options.some((option) => option.id === id)));
                      }} />
                      {section.name}{!section.active && " · désactivée au catalogue"}
                    </label>
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2 pl-6">
                      {section.options.map((option) => (
                        <label key={option.id} className={`flex items-center gap-1.5 text-xs ${sectionEnabled && option.active ? "text-slate-600" : "text-slate-300"}`}>
                          <input type="checkbox" disabled={!sectionEnabled || !option.active} checked={enabledOptionIds.includes(option.id)} onChange={() => setEnabledOptionIds((current) => toggle(current, option.id))} />
                          {option.name}{!option.active && " · désactivée"}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                );
              })}
            </div>
          </div>
        </div>
        <div className="mt-5 flex justify-end">
          <button disabled={saving} className="h-11 rounded-lg bg-[var(--brand-primary)] px-5 text-sm font-bold text-[var(--brand-on-primary)] disabled:opacity-60">{saving ? "Enregistrement…" : "Enregistrer la structure"}</button>
        </div>
      </form>

      <section className="rounded-lg border border-[#e5e7eb] bg-white p-5 card-shadow">
        <h2 className="font-display text-xl">Classes de {year.name || "l’année active"}</h2>
        <p className="mt-1 text-sm text-slate-500">Une subdivision est facultative. Les classes d’humanités comprennent toujours une option.</p>
        <form onSubmit={createClass} className="mt-4 grid gap-3 sm:grid-cols-4">
          <label className="text-xs font-semibold text-slate-600 sm:col-span-2">Promotion
            <select required value={promotionId} onChange={(event) => { setPromotionId(event.target.value); setOptionId(""); }} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal">
              {promotions.map((promotion) => <option key={promotion.id} value={promotion.id}>{promotion.cycleName} · {promotion.name}</option>)}
            </select>
          </label>
          {needsOption && (
            <label className="text-xs font-semibold text-slate-600 sm:col-span-2">Option
              <select required value={optionId} onChange={(event) => setOptionId(event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal">
                <option value="">Choisir une option</option>
                {options.map((option) => <option key={option.id} value={option.id}>{option.sectionName} · {option.name}</option>)}
              </select>
            </label>
          )}
          <label className="text-xs font-semibold text-slate-600">Subdivision (facultative)
            <input value={subdivision} onChange={(event) => setSubdivision(event.target.value)} maxLength={20} placeholder="A, B, C…" className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal" />
          </label>
          <div className="flex items-end">
            <button disabled={saving || !promotionId || (needsOption && !optionId)} className="h-10 w-full rounded-lg border border-[var(--brand-primary)] text-sm font-bold text-[var(--brand-primary)] disabled:opacity-50">Créer la classe</button>
          </div>
        </form>
        {!promotions.length && <p className="mt-3 text-sm text-amber-700">Activez au moins une promotion avant de créer une classe.</p>}
        <div className="mt-5 divide-y divide-slate-100 border-t border-slate-100">
          {classes.map((schoolClass) => (
            <article key={schoolClass.id} className="flex flex-col justify-between gap-1 py-3 sm:flex-row sm:items-center">
              <div>
                <p className="text-sm font-semibold">{schoolClass.name}</p>
                <p className="mt-1 text-xs text-slate-400">{schoolClass.promotion?.cycle.name ?? "Ancienne classe"} · {schoolClass.promotion?.name ?? "Promotion non structurée"}{schoolClass.option ? ` · ${schoolClass.option.section.name} / ${schoolClass.option.name}` : ""}</p>
              </div>
              {schoolClass.subdivision && <span className="w-fit rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">Subdivision {schoolClass.subdivision}</span>}
            </article>
          ))}
          {!classes.length && <p className="py-7 text-center text-sm text-slate-500">Aucune classe pour l’année active.</p>}
        </div>
      </section>
    </div>
  );
}
