import type { ReactNode } from "react";
import AppShellClient from "./AppShellClient";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { defaultBranding } from "@/lib/branding";

export default async function AppShell({ children }: { children: ReactNode }) {
  const session = await getSession();
  const school = session?.schoolId
    ? await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.school_id', ${session.schoolId!}, true)`;
      return tx.school.findUnique({
        where: { id: session.schoolId! },
        select: { name: true, logoUrl: true, primaryColor: true, secondaryColor: true },
      });
    })
    : null;
  return (
    <AppShellClient
      profileName={session?.fullName ?? "Mon compte"}
      profileRole={session?.role ?? ""}
      schoolName={school?.name ?? null}
      schoolLogoUrl={school?.logoUrl ?? null}
      primaryColor={school?.primaryColor ?? defaultBranding.primaryColor}
      secondaryColor={school?.secondaryColor ?? defaultBranding.secondaryColor}
    >
      {children}
    </AppShellClient>
  );
}
