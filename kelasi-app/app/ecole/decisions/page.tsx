import AppShell from "@/components/AppShell";
import DecisionManager from "@/components/DecisionManager";
import { getSession } from "@/lib/auth";
import { homePathForRole } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";

export const instant = false;

export default async function SchoolDecisionsPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!["SCHOOL_ADMIN", "DIRECTION"].includes(session.role)) redirect(homePathForRole(session.role));
  if (!session.schoolId) redirect(homePathForRole(session.role));
  const initialData = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.school_id', ${session.schoolId!}, true)`;
    const year = await tx.schoolYear.findFirst({ where: { schoolId: session.schoolId!, active: true }, select: { id: true, name: true } });
    if (!year) return { classes: [], selectedClassId: null, students: [], decisions: [], schoolYear: null };
    const classes = await tx.schoolClass.findMany({
      where: { schoolId: session.schoolId!, schoolYearId: year.id },
      orderBy: { name: "asc" },
      take: 500,
      select: { id: true, name: true },
    });
    const firstEnrollment = await tx.enrollment.findFirst({
      where: { schoolId: session.schoolId!, schoolYearId: year.id },
      select: { classId: true },
    });
    const schoolClass = classes.find(({ id }) => id === firstEnrollment?.classId) ?? classes[0];
    if (!schoolClass) return { classes, selectedClassId: null, students: [], decisions: [], schoolYear: year.name };
    const enrollments = await tx.enrollment.findMany({
      where: { schoolId: session.schoolId!, schoolYearId: year.id, classId: schoolClass.id },
      orderBy: [{ student: { lastName: "asc" } }, { student: { firstName: "asc" } }],
      take: 500,
      include: { student: { select: { id: true, enrollment: true, firstName: true, lastName: true } } },
    });
    const studentIds = enrollments.map(({ studentId }) => studentId);
    const decisions = studentIds.length ? await tx.decision.findMany({
      where: { schoolId: session.schoolId!, studentId: { in: studentIds } },
      orderBy: { decidedAt: "desc" },
      take: 100,
      include: { student: { select: { id: true, firstName: true, lastName: true, enrollment: true } } },
    }) : [];
    return {
      classes,
      selectedClassId: schoolClass.id,
      students: enrollments.map(({ student }) => student),
      decisions: decisions.map(({ decidedAt, ...decision }) => ({ ...decision, decidedAt: decidedAt.toISOString() })),
      schoolYear: year.name,
    };
  });

  return (
    <AppShell>
      <div className="mx-auto max-w-[1180px] px-4 py-7 sm:px-7">
        <nav className="mb-5 text-xs text-slate-400">Établissement <span className="mx-2">/</span> <span className="text-slate-600">Décisions</span></nav>
        <h1 className="font-display text-[32px] text-slate-900">Décisions scolaires</h1>
        <p className="mt-2 text-sm text-slate-500">Les décisions sont saisies par l’école, avec leur motif et leur date.</p>
        <DecisionManager initialData={initialData} />
      </div>
    </AppShell>
  );
}
