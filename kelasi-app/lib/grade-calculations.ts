export type NumericGrade = { value: number | null; maxPoints: number };

export function gradePercentage(grade: NumericGrade) {
  if (grade.value === null || grade.maxPoints <= 0) return null;
  return (grade.value / grade.maxPoints) * 100;
}

export function averageGradePercentage(grades: NumericGrade[]) {
  const percentages = grades
    .map(gradePercentage)
    .filter((value): value is number => value !== null);
  return percentages.length
    ? percentages.reduce((sum, value) => sum + value, 0) / percentages.length
    : null;
}

export const appreciationLabels = {
  ACQUIS: "Acquis",
  EN_COURS: "En cours d’acquisition",
  A_RENFORCER: "À renforcer",
} as const;
