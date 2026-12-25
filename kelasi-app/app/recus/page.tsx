import AppShell from "@/components/AppShell";
import ReceiptActions from "@/components/ReceiptActions";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";

export const instant = false;

export default async function ReceiptsPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const result = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.school_id', ${session.schoolId ?? ""}, true)`;
    const guardian = session.role === "PARENT"
      ? await tx.guardianStudent.findFirst({ where: { schoolId: session.schoolId ?? "", guardianId: session.id }, include: { student: true } })
      : null;
    if (!guardian) return null;
    const payments = await tx.payment.findMany({ where: { schoolId: session.schoolId ?? "", studentId: guardian.studentId }, include: { fee: true }, orderBy: { paidAt: "desc" } });
    return { student: guardian.student, payments };
  });
  if (!result) return <AppShell><div className="mx-auto max-w-[1180px] px-7 py-10"><h1 className="font-display text-3xl">Reçus</h1><p className="mt-3 text-sm text-slate-500">Aucun enfant lié à ce compte.</p></div></AppShell>;

  return (
    <AppShell>
      <div className="mx-auto max-w-[1180px] px-4 py-7 sm:px-7">
        <nav className="mb-5 text-xs text-slate-400">Frais et transactions <span className="mx-2">/</span> <span className="text-slate-600">Reçus</span></nav>
        <h1 className="font-display text-[32px] text-slate-900">Reçus</h1>
        <p className="mt-2 text-sm text-slate-500">{result.student.firstName} {result.student.lastName}</p>
        <section className="mt-7 grid gap-4 sm:grid-cols-2">
          {result.payments.map((payment) => (
            <article key={payment.id} className="rounded-lg border border-[#e5e7eb] bg-white p-5 card-shadow">
              <div className="flex items-start justify-between"><div><p className="text-sm font-semibold">{payment.fee.name}</p><p className="mt-1 text-xs text-slate-400">{payment.receiptNo}</p></div><span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-[#059669]">Payé</span></div>
              <p className="mt-5 font-display text-2xl font-bold text-[#12307e]">{Number(payment.amount).toLocaleString("fr-CD")} {payment.currency}</p>
              <p className="mt-2 text-xs text-slate-400">Payé le {payment.paidAt.toLocaleDateString("fr-FR")}</p>
              <div className="mt-4"><ReceiptActions receiptNo={payment.receiptNo} studentName={`${result.student.firstName} ${result.student.lastName}`} amount={Number(payment.amount).toLocaleString("fr-CD")} currency={payment.currency} paidAt={payment.paidAt.toLocaleDateString("fr-FR")} /></div>
            </article>
          ))}
        </section>
      </div>
    </AppShell>
  );
}
