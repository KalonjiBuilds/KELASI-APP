import AppShell from "@/components/AppShell";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { homePathForRole } from "@/lib/roles";

export const instant = false;

function money(value: number | string, currency: "CDF" | "USD") {
  return new Intl.NumberFormat("fr-CD", {
    maximumFractionDigits: 2,
    minimumFractionDigits: currency === "CDF" ? 0 : 2,
  }).format(Number(value));
}

export default async function FeesPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== "PARENT") redirect(homePathForRole(session.role));

  const result = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.school_id', ${session.schoolId ?? ""}, true)`;
    const guardian = session.role === "PARENT"
      ? await tx.guardianStudent.findFirst({ where: { schoolId: session.schoolId ?? "", guardianId: session.id }, include: { student: true } })
      : null;
    if (!guardian) return null;
    const fees = await tx.fee.findMany({
      where: { schoolId: session.schoolId ?? "", studentId: guardian.studentId },
      include: { payments: true },
      orderBy: { dueAt: "asc" },
    });
    return { student: guardian.student, fees };
  });

  if (!result) return <AppShell><div className="mx-auto max-w-[1180px] px-7 py-10"><h1 className="font-display text-3xl">Frais à payer</h1><p className="mt-3 text-sm text-slate-500">Aucun enfant lié à ce compte.</p></div></AppShell>;

  const balances = (["CDF", "USD"] as const).map((currency) => {
    const currencyFees = result.fees.filter((fee) => fee.currency === currency);
    const expected = currencyFees.reduce((sum, fee) => sum + Number(fee.amount), 0);
    const paid = currencyFees.reduce((sum, fee) => sum + fee.payments.reduce((feeSum, payment) => feeSum + Number(payment.amount), 0), 0);
    return { currency, expected, paid, remaining: expected - paid };
  });

  return (
    <AppShell>
      <div className="mx-auto max-w-[1180px] px-4 py-7 sm:px-7">
        <nav className="mb-5 text-xs text-slate-400">Frais et transactions <span className="mx-2">/</span> <span className="text-slate-600">Frais à payer</span></nav>
        <h1 className="font-display text-[32px] text-slate-900">Frais à payer</h1>
        <p className="mt-2 text-sm text-slate-500">{result.student.firstName} {result.student.lastName} · {result.student.enrollment}</p>

        <section className="mt-7 grid gap-4 sm:grid-cols-2">
          {balances.map((balance) => (
            <article key={balance.currency} className="rounded-lg border border-[#e5e7eb] bg-white p-5 card-shadow">
              <div className="flex items-center justify-between"><p className="text-sm font-semibold text-slate-700">Solde en {balance.currency}</p><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-500">{balance.currency}</span></div>
              <p className="mt-4 font-display text-3xl font-bold text-[var(--brand-primary)]">{money(balance.remaining, balance.currency)} {balance.currency}</p>
              <div className="mt-4 grid grid-cols-2 gap-3 text-xs"><div className="rounded-lg bg-slate-50 p-3"><p className="text-slate-400">Attendu</p><p className="mt-1 font-semibold">{money(balance.expected, balance.currency)}</p></div><div className="rounded-lg bg-emerald-50 p-3"><p className="text-slate-400">Payé</p><p className="mt-1 font-semibold text-[#059669]">{money(balance.paid, balance.currency)}</p></div></div>
            </article>
          ))}
        </section>

        <section className="mt-5 overflow-hidden rounded-lg border border-[#e5e7eb] bg-white card-shadow">
          <div className="border-b border-slate-100 px-5 py-4"><h2 className="font-display text-xl">Échéancier</h2></div>
          <div className="divide-y divide-slate-100">
            {result.fees.map((fee) => {
              const paid = fee.payments.reduce((sum, payment) => sum + Number(payment.amount), 0);
              const remaining = Number(fee.amount) - paid;
              return (
                <article key={fee.id} className="p-5">
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                    <div><p className="text-sm font-semibold">{fee.name}</p><p className="mt-1 text-xs text-slate-400">Échéance : {fee.dueAt.toLocaleDateString("fr-FR")}</p></div>
                    <span className={`w-fit rounded-full px-2.5 py-1 text-xs font-bold ${remaining <= 0 ? "bg-emerald-50 text-[#059669]" : "bg-orange-50 text-[#f59e0b]"}`}>{remaining <= 0 ? "Payé" : "À payer"}</span>
                  </div>
                  <div className="mt-4 grid grid-cols-3 gap-3 text-xs"><div><p className="text-slate-400">Attendu</p><p className="mt-1 font-semibold">{money(fee.amount.toString(), fee.currency)} {fee.currency}</p></div><div><p className="text-slate-400">Payé</p><p className="mt-1 font-semibold text-[#059669]">{money(paid, fee.currency)} {fee.currency}</p></div><div><p className="text-slate-400">Reste</p><p className="mt-1 font-semibold text-[#ef4444]">{money(remaining, fee.currency)} {fee.currency}</p></div></div>
                </article>
              );
            })}
          </div>
        </section>
        <button disabled className="mt-5 h-11 rounded-lg bg-slate-200 px-5 text-sm font-bold text-slate-500 cursor-not-allowed">Paiement en ligne · Bientôt disponible</button>
      </div>
    </AppShell>
  );
}
