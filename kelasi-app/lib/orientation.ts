export type RiasecKey = "R" | "I" | "A" | "S" | "E" | "C";

export const riasecQuestions: Array<{ text: string; key: RiasecKey }> = [
  { text: "J’aime démonter ou réparer une machine ou un appareil.", key: "R" },
  { text: "J’aime comprendre pourquoi un phénomène se produit.", key: "I" },
  { text: "J’aime inventer une affiche, une histoire ou un dessin.", key: "A" },
  { text: "J’aime expliquer une idée pour aider quelqu’un.", key: "S" },
  { text: "J’aime organiser un groupe autour d’un projet.", key: "E" },
  { text: "J’aime vérifier des données et tenir des listes exactes.", key: "C" },
  { text: "J’aime travailler en plein air ou avec des outils.", key: "R" },
  { text: "J’aime résoudre une énigme avec une méthode logique.", key: "I" },
  { text: "J’aime imaginer plusieurs façons originales de présenter un sujet.", key: "A" },
  { text: "J’aime écouter les difficultés des autres.", key: "S" },
  { text: "J’aime convaincre une équipe de choisir une bonne action.", key: "E" },
  { text: "J’aime classer les informations selon un ordre précis.", key: "C" },
];

export const skillsTests = [
  {
    key: "logique",
    title: "Logique",
    questions: [
      { text: "Quelle suite complète : 3, 6, 12, 24, ?", options: ["36", "48", "30", "42"], answer: 1 },
      { text: "Si tous les Komo sont Moki et aucun Moki n’est Vola, peut-on dire qu’aucun Komo n’est Vola ?", options: ["Oui", "Non", "On ne sait pas", "Seulement parfois"], answer: 0 },
    ],
  },
  {
    key: "langue",
    title: "Langue",
    questions: [
      { text: "Quel mot est le synonyme le plus proche de « précis » ?", options: ["Exact", "Lent", "Ancien", "Large"], answer: 0 },
      { text: "Choisissez la phrase correctement construite.", options: ["Les élèves ont étudier.", "Les élèves ont étudié.", "Les élève ont étudié.", "Les élèves a étudié."], answer: 1 },
    ],
  },
  {
    key: "mathematiques",
    title: "Mathématiques",
    questions: [
      { text: "Combien vaut 15 % de 200 ?", options: ["20", "30", "25", "15"], answer: 1 },
      { text: "Le périmètre d’un carré de côté 6 cm est :", options: ["12 cm", "36 cm", "24 cm", "18 cm"], answer: 2 },
    ],
  },
  {
    key: "sciences",
    title: "Sciences",
    questions: [
      { text: "Quel organe pompe le sang ?", options: ["Poumon", "Cœur", "Foie", "Estomac"], answer: 1 },
      { text: "La plante utilise principalement la lumière pour :", options: ["Dormir", "Produire sa matière", "Bouger", "Chanter"], answer: 1 },
    ],
  },
] as const;

export const fields = [
  { name: "Scientifique", riasec: { R: 2, I: 5, A: 2, S: 2, E: 2, C: 3 }, skills: { logique: 90, langue: 60, mathematiques: 95, sciences: 95 }, description: "Analyse, recherche, sciences et expérimentation." },
  { name: "Technique", riasec: { R: 5, I: 4, A: 2, S: 2, E: 3, C: 4 }, skills: { logique: 80, langue: 55, mathematiques: 85, sciences: 80 }, description: "Conception pratique, outils et résolution de problèmes." },
  { name: "Communication", riasec: { R: 1, I: 3, A: 5, S: 4, E: 5, C: 3 }, skills: { logique: 60, langue: 95, mathematiques: 55, sciences: 50 }, description: "Expression, médias, relations et création de messages." },
  { name: "Santé", riasec: { R: 3, I: 5, A: 2, S: 5, E: 2, C: 4 }, skills: { logique: 75, langue: 70, mathematiques: 70, sciences: 95 }, description: "Soins, observation, laboratoire et aide aux personnes." },
  { name: "Gestion", riasec: { R: 2, I: 3, A: 2, S: 3, E: 5, C: 5 }, skills: { logique: 75, langue: 65, mathematiques: 85, sciences: 55 }, description: "Organisation, commerce, comptes et gestion de projets." },
] as const;

export function riasecFromAnswers(answers: number[]) {
  const result: Record<RiasecKey, number> = { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 };
  riasecQuestions.forEach((question, index) => {
    result[question.key] += answers[index] ?? 0;
  });
  return result;
}

export function skillScores(answers: Record<string, number[]>) {
  return Object.fromEntries(
    skillsTests.map((test) => {
      const selected = answers[test.key] ?? [];
      const correct = selected.filter((answer, index) => answer === test.questions[index].answer).length;
      return [test.key, Math.round((correct / test.questions.length) * 100)];
    }),
  ) as Record<string, number>;
}

export function compatibility(
  riasec: Record<RiasecKey, number>,
  skills: Record<string, number>,
  field: (typeof fields)[number],
) {
  const riasecKeys: RiasecKey[] = ["R", "I", "A", "S", "E", "C"];
  const difference = riasecKeys.reduce((sum, key) => sum + Math.abs(riasec[key] - field.riasec[key] * 2), 0);
  const riasecScore = Math.max(0, Math.round(100 - (difference / 24) * 100));
  const skillScore = Math.round(
    (skills.logique * 0.25 + skills.langue * 0.15 + skills.mathematiques * 0.30 + skills.sciences * 0.30),
  );
  return Math.round(riasecScore * 0.60 + skillScore * 0.40);
}
