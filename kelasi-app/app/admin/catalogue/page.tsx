import AdminCatalogManager from "@/components/AdminCatalogManager";
import AppShell from "@/components/AppShell";
import { getSession } from "@/lib/auth";
import { homePathForRole } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";

export const instant = false;

export default async function SchoolCatalogPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== "SUPERADMIN") redirect(homePathForRole(session.role));

  const sections = await prisma.section.findMany({
    orderBy: { sortOrder: "asc" },
    include: { options: { orderBy: { sortOrder: "asc" } } },
  });

  return (
    <AppShell>
      <div className="mx-auto max-w-[1180px] px-4 py-7 sm:px-7">
        <nav className="mb-5 text-xs text-slate-400">Plateforme <span className="mx-2">/</span> <span className="text-slate-600">Catalogue scolaire</span></nav>
        <h1 className="font-display text-[32px] text-slate-900">Catalogue scolaire</h1>
        <p className="mt-2 text-sm text-slate-500">Gérez les sections et options proposées aux écoles, sans modifier le code.</p>
        <div className="mt-6">
          <AdminCatalogManager sections={sections} />
        </div>
      </div>
    </AppShell>
  );
}
