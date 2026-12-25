"use client";

import { jsPDF } from "jspdf";
import { Download } from "lucide-react";
import { useState } from "react";
import { fetchPdfLogo, hexToRgb } from "@/lib/pdf-branding";

export default function ReceiptActions({
  receiptNo,
  studentName,
  amount,
  currency,
  paidAt,
  schoolName,
  logoUrl,
  primaryColor,
}: {
  receiptNo: string;
  studentName: string;
  amount: string;
  currency: string;
  paidAt: string;
  schoolName: string;
  logoUrl: string | null;
  primaryColor: string;
}) {
  const [logoError, setLogoError] = useState("");

  async function download() {
    setLogoError("");
    let logo: Awaited<ReturnType<typeof fetchPdfLogo>> | null = null;
    if (logoUrl) {
      try {
        logo = await fetchPdfLogo(logoUrl);
      } catch (cause) {
        setLogoError(cause instanceof Error ? cause.message : "Le logo n’a pas pu être intégré au PDF.");
      }
    }

    const pdf = new jsPDF({ unit: "mm", format: "a4" });
    const [red, green, blue] = hexToRgb(primaryColor);
    pdf.setDrawColor(red, green, blue);
    pdf.setTextColor(red, green, blue);
    if (logo) pdf.addImage(logo.dataUrl, logo.format, 18, 14, 18, 18);
    pdf.text(schoolName, 105, 24, { align: "center" });
    pdf.setLineWidth(0.8);
    pdf.line(18, 38, 192, 38);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(16);
    pdf.text("REÇU DE PAIEMENT", 105, 50, { align: "center" });
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(11);
    pdf.setTextColor(40, 40, 40);
    pdf.text(`Reçu : ${receiptNo}`, 18, 68);
    pdf.text(`Élève : ${studentName}`, 18, 78);
    pdf.text(`Montant : ${amount} ${currency}`, 18, 88);
    pdf.text(`Date : ${paidAt}`, 18, 98);
    pdf.save(`${receiptNo}.pdf`);
  }

  return (
    <div>
      <button onClick={download} style={{ color: primaryColor, borderColor: primaryColor }} className="flex h-9 items-center gap-2 rounded-lg border px-3 text-xs font-semibold">
        <Download size={15} />Télécharger
      </button>
      {logoError && <p role="status" className="mt-2 max-w-sm text-xs text-amber-700">PDF créé sans logo : {logoError}</p>}
    </div>
  );
}
