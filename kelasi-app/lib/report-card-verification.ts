import { prisma } from "@/lib/prisma";

export async function verifyReportCard(code: string) {
  const match = /^KLS-([a-z0-9]+)-/i.exec(code);
  if (!match) return null;
  const schoolId = match[1];
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.school_id', ${schoolId}, true)`;
    const report = await tx.reportCard.findFirst({
      where: { schoolId, verificationCode: code, publishedAt: { not: null } },
      select: { studentId: true, schoolYearId: true, period: true, publishedAt: true },
    });
    if (!report) return null;
    const [school, student, year] = await Promise.all([
      tx.school.findUnique({ where: { id: schoolId }, select: { name: true } }),
      tx.student.findFirst({ where: { id: report.studentId, schoolId }, select: { firstName: true, lastName: true, enrollment: true } }),
      tx.schoolYear.findFirst({ where: { id: report.schoolYearId, schoolId }, select: { name: true } }),
    ]);
    if (!school || !student || !year) return null;
    return {
      school: school.name,
      student: `${student.firstName} ${student.lastName}`,
      enrollment: student.enrollment,
      schoolYear: year.name,
      period: report.period,
      publishedAt: report.publishedAt!.toISOString(),
    };
  });
}
