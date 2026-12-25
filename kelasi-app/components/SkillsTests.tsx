"use client";

import { useState } from "react";
import { skillsTests, skillScores } from "@/lib/orientation";

export default function SkillsTests() {
  const [answers, setAnswers] = useState<Record<string, number[]>>({});
  const [submitted, setSubmitted] = useState(false);
  const scores = submitted ? skillScores(answers) : null;

  function submit() {
    setSubmitted(true);
    const result = skillScores(answers);
    localStorage.setItem("kelasi-skills", JSON.stringify(result));
  }

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {skillsTests.map((test) => (
        <section key={test.key} className="rounded-lg border border-[#e5e7eb] bg-white p-5 card-shadow">
          <h2 className="font-display text-xl">{test.title}</h2>
          <div className="mt-4 space-y-5">
            {test.questions.map((question, questionIndex) => (
              <fieldset key={question.text}><legend className="text-sm font-semibold text-slate-700">{questionIndex + 1}. {question.text}</legend><div className="mt-2 grid gap-2">{question.options.map((option, optionIndex) => (
                <label key={option} style={answers[test.key]?.[questionIndex] === optionIndex ? { borderColor: "var(--brand-primary)", backgroundColor: "color-mix(in srgb, var(--brand-primary) 8%, white)" } : undefined} className={`cursor-pointer rounded-lg border px-3 py-2.5 text-sm ${answers[test.key]?.[questionIndex] === optionIndex ? "text-[var(--brand-primary)]" : "border-slate-200 text-slate-600"}`}>
                  <input type="radio" name={`${test.key}-${questionIndex}`} checked={answers[test.key]?.[questionIndex] === optionIndex} onChange={() => setAnswers((current) => {
                    const next = [...(current[test.key] ?? [])];
                    next[questionIndex] = optionIndex;
                    return { ...current, [test.key]: next };
                  })} className="sr-only" />
                  {option}
                </label>
              ))}</div></fieldset>
            ))}
          </div>
        </section>
      ))}
      <div className="lg:col-span-2 flex flex-col items-start gap-4 rounded-lg border border-[#e5e7eb] bg-white p-5 card-shadow">
        <button onClick={submit} className="h-11 rounded-lg bg-[var(--brand-primary)] px-5 text-sm font-bold text-[var(--brand-on-primary)]">Calculer mes résultats</button>
        {scores && <div className="grid w-full gap-3 sm:grid-cols-4">{Object.entries(scores).map(([key, value]) => <div key={key} className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-400 capitalize">{key}</p><p className="mt-1 font-display text-2xl font-bold text-[var(--brand-primary)]">{value}%</p></div>)}</div>}
      </div>
    </div>
  );
}
