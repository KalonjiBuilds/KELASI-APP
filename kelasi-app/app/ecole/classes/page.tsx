import AppShell from "@/components/AppShell";
import SchoolStructureManager from "@/components/SchoolStructureManager";
import { getSession } from "@/lib/auth";
import { homePathForRole } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";

export const instant = false;

function dateValue(date: Date) {
  return date.toISOString().slice(0, 10);
}

export default async function SchoolClassesPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!["SCHOOL_ADMIN", "DIRECTION"].includes(session.role)) redirect(homePathForRole(session.role));
  if (!session.schoolId) redirect("/login");

  const data = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.school_id', ${session.schoolId!}, true)`;
    const [cycles, sections, schoolCycles, schoolPromotions, schoolSections, schoolOptions, year] = await Promise.all([
      tx.cycle.findMany({ orderBy: { sortOrder: "asc" }, include: { promotions: { orderBy: { sortOrder: "asc" } } } }),
      tx.section.findMany({ orderBy: { sortOrder: "asc" }, include: { options: { orderBy: { sortOrder: "asc" } } } }),
      tx.schoolCycle.findMany({ where: { schoolId: session.schoolId! }, select: { cycleId: true } }),
      tx.schoolPromotion.findMany({ where: { schoolId: session.schoolId! }, select: { promotionId: true } }),
      tx.schoolSection.findMany({ where: { schoolId: session.schoolId! }, select: { sectionId: true } }),
      tx.schoolOption.findMany({ where: { schoolId: session.schoolId! }, select: { optionId: true } }),
      tx.schoolYear.findFirst({ where: { schoolId: session.schoolId!, active: true } }),
    ]);
    const classes = year
      ? await tx.schoolClass.findMany({
        where: { schoolId: session.schoolId!, schoolYearId: year.id },
        orderBy: [{ promotion: { sortOrder: "asc" } }, { option: { name: "asc" } }, { subdivision: "asc" }],
        include: { promotion: { include: { cycle: true } }, option: { include: { section: true } } },
      })
      : [];
    return {
      cycles,
      sections,
      cycleIds: schoolCycles.map(({ cycleId }) => cycleId),
      promotionIds: schoolPromotions.map(({ promotionId }) => promotionId),
      sectionIds: schoolSections.map(({ sectionId }) => sectionId),
      optionIds: schoolOptions.map(({ optionId }) => optionId),
      year: year
        ? { name: year.name, startDate: dateValue(year.startDate), endDate: dateValue(year.endDate) }
        : { name: "2026-2027", startDate: "2026-09-01", endDate: "2027-07-31" },
      classes,
    };
  });

  return (
    <AppShell>
      <div className="mx-auto max-w-[1180px] px-4 py-7 sm:px-7">
        <nav className="mb-5 text-xs text-slate-400">École <span className="mx-2">/</span> <span className="text-slate-600">Classes</span></nav>
        <h1 className="font-display text-[32px] text-slate-900">Structure scolaire</h1>
        <p className="mt-2 text-sm text-slate-500">Activez les niveaux organisés par votre établissement, puis créez les classes de l’année.</p>
        <div className="mt-6">
          <SchoolStructureManager
            cycles={data.cycles}
            sections={data.sections}
            initialCycleIds={data.cycleIds}
            initialPromotionIds={data.promotionIds}
            initialSectionIds={data.sectionIds}
            initialOptionIds={data.optionIds}
            initialYear={data.year}
            classes={data.classes}
          />
        </div>
      </div>
    </AppShell>
  );
}
