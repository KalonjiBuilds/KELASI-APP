"use client";

import { jsPDF } from "jspdf";
import { Download } from "lucide-react";

export default function ReceiptActions({
  receiptNo,
  studentName,
  amount,
  currency,
  paidAt,
}: {
  receiptNo: string;
  studentName: string;
  amount: string;
  currency: string;
  paidAt: string;
}) {
  function download() {
    const pdf = new jsPDF({ unit: "mm", format: "a4" });
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(18);
    pdf.text("RECU DE PAIEMENT", 105, 24, { align: "center" });
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(11);
    pdf.text(`Reçu : ${receiptNo}`, 18, 45);
    pdf.text(`Élève : ${studentName}`, 18, 55);
    pdf.text(`Montant : ${amount} ${currency}`, 18, 65);
    pdf.text(`Date : ${paidAt}`, 18, 75);
    pdf.text("Institut Mwangaza", 18, 105);
    pdf.save(`${receiptNo}.pdf`);
  }

  return (
    <button onClick={download} className="flex h-9 items-center gap-2 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-[#12307e]">
      <Download size={15} />Télécharger
    </button>
  );
}
