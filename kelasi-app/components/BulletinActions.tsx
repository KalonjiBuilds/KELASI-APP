"use client";

import { jsPDF } from "jspdf";
import { Download, Printer } from "lucide-react";

export default function BulletinActions({
  studentName,
  matricule,
  period,
  average,
  grades,
  code,
}: {
  studentName: string;
  matricule: string;
  period: number;
  average: string;
  grades: Array<{ subject: string; value: number }>;
  code: string;
}) {
  function exportPdf() {
    const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(18);
    pdf.text("BULLETIN SCOLAIRE", 105, 20, { align: "center" });
    pdf.setFontSize(11);
    pdf.setFont("helvetica", "normal");
    pdf.text(`Élève : ${studentName}`, 18, 38);
    pdf.text(`Matricule : ${matricule}`, 18, 46);
    pdf.text(`Période ${period} - Année 2026-2027`, 18, 54);
    pdf.text(`Moyenne : ${average}/100`, 18, 62);
    let y = 78;
    grades.forEach((grade) => {
      pdf.text(`${grade.subject}`, 18, y);
      pdf.text(`${grade.value}/100`, 150, y);
      y += 12;
    });
    pdf.setFontSize(9);
    pdf.text(`Code de vérification : ${code}`, 18, 285);
    pdf.save(`bulletin-${matricule}-periode-${period}.pdf`);
  }

  return (
    <div className="flex gap-2 print:hidden">
      <button onClick={() => window.print()} className="flex h-10 items-center gap-2 rounded-lg border border-slate-200 px-3 text-sm font-semibold text-[#12307e]"><Printer size={16} />Imprimer</button>
      <button onClick={exportPdf} className="flex h-10 items-center gap-2 rounded-lg bg-[#12307e] px-3 text-sm font-semibold text-white"><Download size={16} />Exporter PDF</button>
    </div>
  );
}
