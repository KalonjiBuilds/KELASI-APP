import AppShell from "@/components/AppShell";
import ReportCardManager from "@/components/ReportCardManager";
import { getSession } from "@/lib/auth";
import { homePathForRole } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";

export const instant = false;

export default async function SchoolReportCardsPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!["SCHOOL_ADMIN", "DIRECTION"].includes(session.role)) redirect(homePathForRole(session.role));
  if (!session.schoolId) redirect("/login");

  const data = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.school_id', ${session.schoolId!}, true)`;
    const year = await tx.schoolYear.findFirst({
      where: { schoolId: session.schoolId!, active: true },
      select: { id: true, name: true },
    });
    const classes = year
      ? await tx.schoolClass.findMany({
        where: { schoolId: session.schoolId!, schoolYearId: year.id, promotionId: { not: null } },
        orderBy: [{ promotion: { sortOrder: "asc" } }, { option: { name: "asc" } }, { subdivision: "asc" }],
        select: { id: true, name: true },
      })
      : [];
    return { yearName: year?.name ?? null, classes };
  });

  return (
    <AppShell>
      <div className="mx-auto max-w-[1180px] px-4 py-7 sm:px-7">
        <nav className="mb-5 text-xs text-slate-400">École <span className="mx-2">/</span> Scolarité <span className="mx-2">/</span><span className="text-slate-600">Bulletins</span></nav>
        <h1 className="font-display text-[32px] text-slate-900">Bulletins scolaires</h1>
        <p className="mt-2 text-sm text-slate-500">Vérifiez les saisies, puis publiez ou dépubliez les bulletins d’une classe et d’une période.</p>
        {!data.yearName && <p role="alert" className="mt-5 rounded-lg bg-amber-50 p-4 text-sm text-amber-800">Configurez une année scolaire active dans Structure scolaire.</p>}
        <div className="mt-6">
          <ReportCardManager classes={data.classes} yearName={data.yearName} />
        </div>
      </div>
    </AppShell>
  );
}
