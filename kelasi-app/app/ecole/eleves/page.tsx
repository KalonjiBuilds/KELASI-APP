import AppShell from "@/components/AppShell";
import StudentsManager from "@/components/StudentsManager";
import { getSession } from "@/lib/auth";
import { homePathForRole } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";

export const instant = false;

export default async function StudentsPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!["SCHOOL_ADMIN", "DIRECTION"].includes(session.role)) redirect(homePathForRole(session.role));
  if (!session.schoolId) redirect("/login");

  const classes = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.school_id', ${session.schoolId!}, true)`;
    const year = await tx.schoolYear.findFirst({
      where: { schoolId: session.schoolId!, active: true },
      select: { id: true, name: true },
    });
    const [schoolClasses, students, total] = await Promise.all([
      year
        ? tx.schoolClass.findMany({
          where: { schoolId: session.schoolId!, schoolYearId: year.id, promotionId: { not: null } },
          orderBy: [{ promotion: { sortOrder: "asc" } }, { option: { name: "asc" } }, { subdivision: "asc" }],
          select: { id: true, name: true },
        })
        : Promise.resolve([]),
      tx.student.findMany({
        where: { schoolId: session.schoolId! },
        orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
        take: 50,
        include: {
          enrollments: {
            where: { schoolId: session.schoolId!, schoolYearId: year?.id ?? "__no_active_year__" },
            take: 1,
            include: { class: { select: { name: true } } },
          },
        },
      }),
      tx.student.count({ where: { schoolId: session.schoolId! } }),
    ]);
    return {
      yearName: year?.name ?? null,
      classes: schoolClasses,
      students: students.map((student) => ({
        id: student.id,
        enrollment: student.enrollment,
        firstName: student.firstName,
        lastName: student.lastName,
        birthDate: student.birthDate?.toISOString().slice(0, 10) ?? null,
        active: student.active,
        hasStudentAccess: Boolean(student.userId),
        className: student.enrollments[0]?.class.name ?? null,
      })),
      page: 1,
      totalPages: Math.max(1, Math.ceil(total / 50)),
      total,
      schoolYear: year?.name ?? null,
    };
  });

  return (
    <AppShell>
      <div className="mx-auto max-w-[1180px] px-4 py-7 sm:px-7">
        <nav className="mb-5 text-xs text-slate-400">École <span className="mx-2">/</span> <span className="text-slate-600">Élèves</span></nav>
        <h1 className="font-display text-[32px] text-slate-900">Élèves</h1>
        <p className="mt-2 text-sm text-slate-500">
          {classes.yearName ? `Inscriptions pour l’année ${classes.yearName}.` : "Configurez une année scolaire active avant les inscriptions."}
        </p>
        <div className="mt-6">
          <StudentsManager
            classes={classes.classes}
            yearName={classes.yearName}
            initialData={{
              students: classes.students,
              page: classes.page,
              totalPages: classes.totalPages,
              total: classes.total,
              schoolYear: classes.schoolYear,
            }}
          />
        </div>
      </div>
    </AppShell>
  );
}
