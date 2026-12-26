import AppShell from "@/components/AppShell";
import GradebookManager from "@/components/GradebookManager";
import { getSession } from "@/lib/auth";
import { homePathForRole } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";

export const instant = false;

export default async function GradesPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!["SCHOOL_ADMIN", "DIRECTION", "TEACHER"].includes(session.role)) redirect(homePathForRole(session.role));
  if (!session.schoolId) redirect("/login");

  const data = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.school_id', ${session.schoolId!}, true)`;
    const year = await tx.schoolYear.findFirst({
      where: { schoolId: session.schoolId!, active: true },
      select: { name: true, id: true },
    });
    const classes = year
      ? await tx.schoolClass.findMany({
        where: { schoolId: session.schoolId!, schoolYearId: year.id, promotionId: { not: null } },
        orderBy: [{ promotion: { sortOrder: "asc" } }, { option: { name: "asc" } }, { subdivision: "asc" }],
        select: { id: true, name: true, promotion: { select: { cycle: { select: { code: true } } } } },
      })
      : [];
    return {
      yearName: year?.name ?? null,
      classes: classes.map((schoolClass) => ({
        id: schoolClass.id,
        name: schoolClass.name,
        cycleCode: schoolClass.promotion?.cycle.code ?? null,
      })),
    };
  });

  return (
    <AppShell>
      <div className="mx-auto max-w-[1180px] px-4 py-7 sm:px-7">
        <nav className="mb-5 text-xs text-slate-400">École <span className="mx-2">/</span> Scolarité <span className="mx-2">/</span><span className="text-slate-600">Notes</span></nav>
        <h1 className="font-display text-[32px] text-slate-900">Notes et appréciations</h1>
        <p className="mt-2 text-sm text-slate-500">Saisissez les résultats d’une matière pour toute une classe, période par période.</p>
        {!data.yearName && <p role="alert" className="mt-5 rounded-lg bg-amber-50 p-4 text-sm text-amber-800">Configurez une année scolaire active dans Structure scolaire.</p>}
        {!!data.yearName && !data.classes.length && <p className="mt-5 rounded-lg bg-amber-50 p-4 text-sm text-amber-800">Créez une classe structurée avant de saisir les résultats.</p>}
        <div className="mt-6">
          <GradebookManager
            classes={data.classes}
            yearName={data.yearName}
            canManageCourses={["SCHOOL_ADMIN", "DIRECTION"].includes(session.role)}
          />
        </div>
      </div>
    </AppShell>
  );
}
