import { Prisma } from "@prisma/client";
import { generateActivationCode, hashActivationCode } from "@/lib/auth";
import type { StudentImportRow } from "@/lib/student-csv";

export type ValidatedStudentImport = {
  line: number;
  firstName: string;
  lastName: string;
  enrollment: string;
  className: string;
  classId: string;
};

export async function validateStudentImport(
  tx: Prisma.TransactionClient,
  schoolId: string,
  rows: StudentImportRow[],
) {
  const year = await tx.schoolYear.findFirst({ where: { schoolId, active: true }, select: { id: true } });
  if (!year) return { yearId: null, validRows: [] as ValidatedStudentImport[], errors: ["Aucune année scolaire active n’est configurée."] };

  const classes = await tx.schoolClass.findMany({
    where: { schoolId, schoolYearId: year.id, promotionId: { not: null } },
    select: { id: true, name: true },
  });
  const classIds = new Map(classes.map((schoolClass) => [normalizeClassName(schoolClass.name), schoolClass]));
  const rowsWithNormalizedEnrollment = rows.map((row) => ({ ...row, enrollment: row.enrollment.toUpperCase() }));
  const duplicateCounts = new Map<string, number>();
  for (const row of rowsWithNormalizedEnrollment) {
    duplicateCounts.set(row.enrollment, (duplicateCounts.get(row.enrollment) ?? 0) + 1);
  }
  const existing = rows.length
    ? await tx.student.findMany({
      where: { schoolId, enrollment: { in: [...duplicateCounts.keys()] } },
      select: { enrollment: true },
    })
    : [];
  const existingEnrollments = new Set(existing.map(({ enrollment }) => enrollment.toUpperCase()));
  const validRows: ValidatedStudentImport[] = [];
  const errors: string[] = [];

  for (const row of rowsWithNormalizedEnrollment) {
    const issues: string[] = [];
    if (row.firstName.length < 2 || row.firstName.length > 60) issues.push("prénom invalide");
    if (row.lastName.length < 2 || row.lastName.length > 60) issues.push("nom invalide");
    if (!/^[A-Z0-9-]{3,30}$/.test(row.enrollment)) issues.push("matricule invalide");
    if (duplicateCounts.get(row.enrollment)! > 1) issues.push("matricule répété dans le fichier");
    if (existingEnrollments.has(row.enrollment)) issues.push("matricule déjà utilisé");
    const schoolClass = classIds.get(normalizeClassName(row.className));
    if (!schoolClass) issues.push("classe inconnue pour l’année active");
    if (issues.length) errors.push(`Ligne ${row.line} : ${issues.join(", ")}.`);
    else {
      validRows.push({
        line: row.line,
        firstName: row.firstName,
        lastName: row.lastName,
        enrollment: row.enrollment,
        className: row.className,
        classId: schoolClass!.id,
      });
    }
  }
  return { yearId: year.id, validRows, errors };
}

export function normalizeClassName(name: string) {
  return name.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").toLocaleLowerCase("fr");
}

export async function createStudentWithActivationCode(
  tx: Prisma.TransactionClient,
  input: {
    schoolId: string;
    schoolYearId: string;
    classId: string;
    enrollment: string;
    firstName: string;
    lastName: string;
    birthDate?: Date | null;
  },
) {
  const student = await tx.student.create({
    data: {
      schoolId: input.schoolId,
      enrollment: input.enrollment,
      firstName: input.firstName,
      lastName: input.lastName,
      birthDate: input.birthDate ?? null,
    },
  });
  await tx.enrollment.create({
    data: {
      schoolId: input.schoolId,
      studentId: student.id,
      classId: input.classId,
      schoolYearId: input.schoolYearId,
    },
  });
  const code = generateActivationCode();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await tx.activationCode.create({
    data: {
      schoolId: input.schoolId,
      studentId: student.id,
      codeHash: hashActivationCode(code),
      expiresAt,
    },
  });
  return { student, code, expiresAt };
}
