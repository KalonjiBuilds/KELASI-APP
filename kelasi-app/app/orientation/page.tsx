import AppShell from "@/components/AppShell";
import OrientationTool from "@/components/OrientationTool";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";

export const instant = false;

export default async function OrientationPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const result = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.school_id', ${session.schoolId ?? ""}, true)`;
    const student = session.role === "PARENT"
      ? (await tx.guardianStudent.findFirst({ where: { schoolId: session.schoolId ?? "", guardianId: session.id }, include: { student: true } }))?.student
      : session.role === "STUDENT"
        ? await tx.student.findUnique({ where: { userId: session.id } })
        : null;
    if (!student) return null;
    const grades = await tx.grade.findMany({ where: { schoolId: session.schoolId ?? "", studentId: student.id, period: { in: [1, 2] } }, include: { subject: true }, orderBy: { value: "desc" } });
    return { student, strongest: grades[0] ?? null, improving: grades.length ? grades[grades.length - 1] : null };
  });

  return (
    <AppShell>
      <div className="mx-auto max-w-[1180px] px-4 py-7 sm:px-7">
        <nav className="mb-5 text-xs text-slate-400">Orientation <span className="mx-2">/</span> <span className="text-slate-600">Mes points forts</span></nav>
        <h1 className="font-display text-[32px] text-slate-900">Explorer mon orientation</h1>
        <p className="mt-2 text-sm text-slate-500">{result ? `${result.student.firstName} ${result.student.lastName} · ${result.student.enrollment}` : "Questionnaire d’intérêts RIASEC"}</p>
        {result?.strongest && result?.improving && <div className="mt-5 grid gap-4 sm:grid-cols-2"><article className="rounded-lg border border-[#e5e7eb] bg-white p-4 card-shadow"><p className="text-xs text-slate-400">Point fort scolaire</p><p className="mt-2 font-display text-xl font-bold text-[#059669]">{result.strongest.subject.name}</p></article><article className="rounded-lg border border-[#e5e7eb] bg-white p-4 card-shadow"><p className="text-xs text-slate-400">Sujet à approfondir</p><p className="mt-2 font-display text-xl font-bold text-[#f59e0b]">{result.improving.subject.name}</p></article></div>}
        <div className="mt-7"><OrientationTool /></div>
      </div>
    </AppShell>
  );
}
