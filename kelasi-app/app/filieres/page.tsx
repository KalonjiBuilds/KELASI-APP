import FieldsPageClient from "@/components/FieldsPageClient";
import { getSession } from "@/lib/auth";
import { homePathForRole } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";

export const instant = false;

export default async function FieldsPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!["PARENT", "STUDENT"].includes(session.role)) {
    redirect(homePathForRole(session.role));
  }

  const school = session.schoolId
    ? await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.school_id', ${session.schoolId!}, true)`;
      return tx.school.findUnique({
        where: { id: session.schoolId! },
        select: { name: true, logoUrl: true, primaryColor: true, secondaryColor: true },
      });
    })
    : null;

  return (
    <FieldsPageClient
      profileName={session.fullName}
      profileRole={session.role}
      schoolName={school?.name ?? null}
      schoolLogoUrl={school?.logoUrl ?? null}
      primaryColor={school?.primaryColor}
      secondaryColor={school?.secondaryColor}
    />
  );
}
