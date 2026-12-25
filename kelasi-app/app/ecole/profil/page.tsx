import AppShell from "@/components/AppShell";
import SchoolProfileForm from "@/components/SchoolProfileForm";
import { getSession } from "@/lib/auth";
import { homePathForRole } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";

export const instant = false;

export default async function SchoolProfilePage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!["SCHOOL_ADMIN", "DIRECTION"].includes(session.role)) {
    redirect(homePathForRole(session.role));
  }
  if (!session.schoolId) redirect("/login");

  const school = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.school_id', ${session.schoolId!}, true)`;
    return tx.school.findUnique({
      where: { id: session.schoolId! },
      select: {
        name: true,
        logoUrl: true,
        motto: true,
        address: true,
        contactEmail: true,
        contactPhone: true,
        primaryColor: true,
        secondaryColor: true,
      },
    });
  });
  if (!school) redirect("/ecole");

  return (
    <AppShell>
      <div className="mx-auto max-w-[1180px] px-4 py-7 sm:px-7">
        <nav className="mb-5 text-xs text-slate-400">École <span className="mx-2">/</span> <span className="text-slate-600">Profil</span></nav>
        <h1 className="font-display text-[32px] text-slate-900">Profil de l’école</h1>
        <p className="mt-2 text-sm text-slate-500">Gérez l’identité affichée dans vos espaces scolaires.</p>
        <div className="mt-6">
          <SchoolProfileForm initial={school} />
        </div>
      </div>
    </AppShell>
  );
}
