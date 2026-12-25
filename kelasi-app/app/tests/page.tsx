import AppShell from "@/components/AppShell";
import SkillsTests from "@/components/SkillsTests";
import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";

export const instant = false;

export default async function TestsPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  return (
    <AppShell>
      <div className="mx-auto max-w-[1180px] px-4 py-7 sm:px-7">
        <nav className="mb-5 text-xs text-slate-400">Orientation <span className="mx-2">/</span> <span className="text-slate-600">Tests</span></nav>
        <h1 className="font-display text-[32px] text-slate-900">Tests courts</h1>
        <p className="mt-2 text-sm text-slate-500">Logique, langue, mathématiques et sciences. Ces exercices sont originaux et non chronométrés.</p>
        <div className="mt-7"><SkillsTests /></div>
      </div>
    </AppShell>
  );
}
