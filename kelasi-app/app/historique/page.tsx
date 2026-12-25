import AppShell from "@/components/AppShell";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { homePathForRole } from "@/lib/roles";

export const instant = false;

export default async function HistoryPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== "PARENT") redirect(homePathForRole(session.role));
  const page = Math.max(1, Number((await searchParams).page ?? "1"));
  const pageSize = 10;

  const result = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.school_id', ${session.schoolId ?? ""}, true)`;
    const guardian = session.role === "PARENT"
      ? await tx.guardianStudent.findFirst({ where: { schoolId: session.schoolId ?? "", guardianId: session.id }, include: { student: true } })
      : null;
    if (!guardian) return null;
    const [payments, total] = await Promise.all([
      tx.payment.findMany({ where: { schoolId: session.schoolId ?? "", studentId: guardian.studentId }, include: { fee: true }, orderBy: { paidAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize }),
      tx.payment.count({ where: { schoolId: session.schoolId ?? "", studentId: guardian.studentId } }),
    ]);
    return { student: guardian.student, payments, total };
  });
  if (!result) return <AppShell><div className="mx-auto max-w-[1180px] px-7 py-10"><h1 className="font-display text-3xl">Historique</h1><p className="mt-3 text-sm text-slate-500">Aucun enfant lié à ce compte.</p></div></AppShell>;
  const totalPages = Math.max(1, Math.ceil(result.total / pageSize));

  return (
    <AppShell>
      <div className="mx-auto max-w-[1180px] px-4 py-7 sm:px-7">
        <nav className="mb-5 text-xs text-slate-400">Frais et transactions <span className="mx-2">/</span> <span className="text-slate-600">Historique</span></nav>
        <h1 className="font-display text-[32px] text-slate-900">Historique des paiements</h1>
        <p className="mt-2 text-sm text-slate-500">{result.student.firstName} {result.student.lastName} · {result.student.enrollment}</p>
        <section className="mt-7 overflow-hidden rounded-lg border border-[#e5e7eb] bg-white card-shadow">
          {result.payments.length ? (
            <div className="divide-y divide-slate-100">{result.payments.map((payment) => (
              <article key={payment.id} className="flex items-center justify-between px-5 py-4"><div><p className="text-sm font-semibold">{payment.fee.name}</p><p className="mt-1 text-xs text-slate-400">{payment.paidAt.toLocaleDateString("fr-FR")} · {payment.receiptNo}</p></div><div className="text-right"><p className="font-display text-lg font-bold text-[#059669]">{Number(payment.amount).toLocaleString("fr-CD")} {payment.currency}</p><span className="text-xs text-slate-400">Payé</span></div></article>
            ))}</div>
          ) : <p className="px-5 py-10 text-center text-sm text-slate-500">Aucun paiement enregistré.</p>}
          <div className="flex justify-between border-t border-slate-100 px-5 py-3 text-xs"><a href={`/historique?page=${Math.max(1, page - 1)}`} className={page <= 1 ? "pointer-events-none text-slate-300" : "font-semibold text-[var(--brand-primary)]"}>Précédent</a><span className="text-slate-400">{page} / {totalPages}</span><a href={`/historique?page=${Math.min(totalPages, page + 1)}`} className={page >= totalPages ? "pointer-events-none text-slate-300" : "font-semibold text-[var(--brand-primary)]"}>Suivant</a></div>
        </section>
      </div>
    </AppShell>
  );
}
