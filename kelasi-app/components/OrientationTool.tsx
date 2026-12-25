"use client";

import { useMemo, useState } from "react";
import { riasecQuestions, riasecFromAnswers } from "@/lib/orientation";

const labels = { R: "Réaliste", I: "Investigateur", A: "Créatif", S: "Social", E: "Entrepreneur", C: "Conscientieux" };

export default function OrientationTool() {
  const [answers, setAnswers] = useState<number[]>(Array(riasecQuestions.length).fill(1));
  const [submitted, setSubmitted] = useState(false);
  const profile = useMemo(() => riasecFromAnswers(answers), [answers]);
  const ranked = useMemo(() => Object.entries(profile).sort((a, b) => b[1] - a[1]) as Array<[keyof typeof labels, number]>, [profile]);

  function save() {
    setSubmitted(true);
    localStorage.setItem("kelasi-riasec", JSON.stringify(profile));
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
      <section className="rounded-lg border border-[#e5e7eb] bg-white p-5 card-shadow">
        <div className="mb-5 flex items-center justify-between"><div><h2 className="font-display text-xl">Questionnaire RIASEC</h2><p className="mt-1 text-sm text-slate-500">Répondez selon vos préférences actuelles.</p></div><span className="text-xs text-slate-400">{riasecQuestions.length} questions</span></div>
        <div className="space-y-3">
          {riasecQuestions.map((question, index) => (
            <fieldset key={question.text} className="rounded-lg border border-slate-100 p-4">
              <legend className="px-1 text-sm font-semibold text-slate-700">{index + 1}. {question.text}</legend>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[["Pas vraiment", 0], ["Un peu", 1], ["Assez", 2], ["Beaucoup", 3]].map(([label, value]) => (
                  <label key={String(label)} style={answers[index] === value ? { borderColor: "var(--brand-primary)", backgroundColor: "color-mix(in srgb, var(--brand-primary) 8%, white)" } : undefined} className={`cursor-pointer rounded-lg border px-2 py-2 text-center text-xs ${answers[index] === value ? "text-[var(--brand-primary)]" : "border-slate-200 text-slate-500"}`}>
                    <input type="radio" name={`question-${index}`} checked={answers[index] === value} onChange={() => setAnswers((current) => current.map((item, itemIndex) => itemIndex === index ? Number(value) : item))} className="sr-only" />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
        </div>
        <button onClick={save} className="mt-5 h-11 rounded-lg bg-[var(--brand-primary)] px-5 text-sm font-bold text-[var(--brand-on-primary)]">Voir mon profil</button>
      </section>
      <aside className="h-fit rounded-lg border border-[#e5e7eb] bg-white p-5 card-shadow">
        <h2 className="font-display text-xl">Mon profil d&apos;intérêt</h2>
        {submitted ? (
          <div className="mt-5 space-y-4">
            {ranked.map(([key, value]) => (
              <div key={key}><div className="flex justify-between text-sm"><span className="font-semibold">{labels[key]}</span><span className="text-slate-400">{value} pts</span></div><div className="mt-2 h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-[var(--brand-secondary)]" style={{ width: `${Math.min(100, (value / 18) * 100)}%` }} /></div></div>
            ))}
            <p className="rounded-lg bg-emerald-50 p-3 text-sm leading-6 text-[#059669]">Votre profil met notamment en évidence {labels[ranked[0][0]]} et {labels[ranked[1][0]]}. Explorez les filières liées à ces préférences.</p>
          </div>
        ) : <p className="mt-4 text-sm leading-6 text-slate-500">Terminez le questionnaire pour obtenir une synthèse de vos préférences.</p>}
      </aside>
    </div>
  );
}
