"use client";

import { jsPDF } from "jspdf";
import { Download, Printer } from "lucide-react";
import { useState } from "react";
import { fetchPdfLogo, hexToRgb } from "@/lib/pdf-branding";
import { readableTextColor } from "@/lib/branding";

export default function BulletinActions({
  studentName,
  matricule,
  period,
  schoolYear,
  average,
  grades,
  code,
  schoolName,
  schoolCode,
  schoolAddress,
  className,
  logoUrl,
  primaryColor,
}: {
  studentName: string;
  matricule: string;
  period: number;
  schoolYear: string;
  average: string;
  grades: Array<{ subject: string; value: number | null; maxPoints: number; appreciation: string | null }>;
  code: string;
  schoolName: string;
  schoolCode: string;
  schoolAddress: string | null;
  className: string;
  logoUrl: string | null;
  primaryColor: string;
}) {
  const [logoError, setLogoError] = useState("");

  async function exportPdf() {
    setLogoError("");
    let logo: Awaited<ReturnType<typeof fetchPdfLogo>> | null = null;
    if (logoUrl) {
      try {
        logo = await fetchPdfLogo(logoUrl);
      } catch (cause) {
        setLogoError(cause instanceof Error ? cause.message : "Le logo n’a pas pu être intégré au PDF.");
      }
    }

    const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const [red, green, blue] = hexToRgb(primaryColor);
    pdf.setDrawColor(red, green, blue);
    pdf.setTextColor(red, green, blue);
    if (logo) pdf.addImage(logo.dataUrl, logo.format, 18, 10, 22, 18);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(9);
    pdf.text("RÉPUBLIQUE DÉMOCRATIQUE DU CONGO", 105, 13, { align: "center" });
    pdf.setFontSize(7);
    pdf.text("MINISTÈRE DE L’ENSEIGNEMENT PRIMAIRE, SECONDAIRE ET TECHNIQUE", 105, 18, { align: "center" });
    pdf.setTextColor(40, 40, 40);
    pdf.setFontSize(8);
    pdf.text(schoolName, 105, 24, { align: "center" });
    pdf.setLineWidth(0.4);
    pdf.line(18, 30, 192, 30);

    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(10);
    pdf.text("BULLETIN SCOLAIRE", 105, 38, { align: "center" });
    pdf.setFontSize(8);
    pdf.setFont("helvetica", "normal");
    pdf.rect(18, 42, 174, 20);
    pdf.line(105, 42, 105, 62);
    pdf.setFont("helvetica", "bold");
    pdf.text("ÉLÈVE", 21, 47);
    pdf.text("CLASSE", 108, 47);
    pdf.setFont("helvetica", "normal");
    pdf.text(studentName, 21, 52);
    pdf.text(className || "—", 108, 52);
    pdf.text(`N° permanent : ${matricule}`, 21, 58);
    pdf.text(`Code école : ${schoolCode}`, 108, 58);

    pdf.setFont("helvetica", "bold");
    pdf.text(`ANNÉE SCOLAIRE ${schoolYear} · PÉRIODE ${period}`, 105, 68, { align: "center" });
    pdf.setFontSize(7);
    pdf.setFont("helvetica", "normal");

    let y = 76;
    pdf.setFillColor(235, 235, 235);
    pdf.rect(18, y - 5, 174, 8, "F");
    pdf.setFont("helvetica", "bold");
    pdf.text("BRANCHE", 21, y);
    pdf.text("PTS", 112, y);
    pdf.text("MAX", 132, y);
    pdf.text("TOTAL", 154, y);
    pdf.text("%", 177, y);
    pdf.setFont("helvetica", "normal");
    y += 7;
    grades.forEach((grade) => {
      if (y > 250) {
        pdf.addPage();
        y = 20;
      }
      const percentage = grade.value === null
        ? null
        : (grade.value / grade.maxPoints) * 100;
      pdf.text(grade.subject, 18, y);
      pdf.text(
        grade.value === null
          ? (grade.appreciation ?? "Appréciation")
          : grade.value.toFixed(1),
        112,
        y,
        { align: "right" },
      );
      pdf.text(grade.maxPoints.toFixed(0), 132, y, { align: "right" });
      pdf.text(grade.value === null ? "—" : grade.value.toFixed(1), 154, y, { align: "right" });
      pdf.text(percentage === null ? "Appréciation" : `${percentage.toFixed(1)}%`, 177, y, { align: "right" });
      pdf.line(18, y + 3, 192, y + 3);
      y += 9;
    });
    pdf.setFont("helvetica", "bold");
    pdf.text("MOYENNE GÉNÉRALE", 21, y + 4);
    pdf.text(average, 177, y + 4, { align: "right" });
    pdf.line(18, y + 8, 192, y + 8);
    y += 18;

    pdf.setFontSize(9);
    if (y > 270) {
      pdf.addPage();
      y = 20;
    }
    pdf.setFont("helvetica", "normal");
    pdf.text(`École : ${schoolName}`, 18, y);
    if (schoolAddress) pdf.text(`Adresse : ${schoolAddress}`, 18, y + 5);
    pdf.text("Signature de l’élève", 18, y + 20);
    pdf.text("Sceau de l’école", 105, y + 20, { align: "center" });
    pdf.text("Chef d’établissement", 192, y + 20, { align: "right" });
    pdf.setFontSize(8);
    pdf.text(`Code de vérification : ${code}`, 18, 285);
    pdf.save(`bulletin-${matricule}-periode-${period}.pdf`);
  }

  return (
    <div className="print:hidden">
      <div className="flex gap-2">
        <button onClick={() => window.print()} style={{ color: primaryColor, borderColor: primaryColor }} className="flex h-10 items-center gap-2 rounded-lg border px-3 text-sm font-semibold"><Printer size={16} />Imprimer</button>
        <button onClick={exportPdf} style={{ backgroundColor: primaryColor, color: readableTextColor(primaryColor) }} className="flex h-10 items-center gap-2 rounded-lg px-3 text-sm font-semibold"><Download size={16} />Exporter PDF</button>
      </div>
      {logoError && <p role="status" className="mt-2 max-w-sm text-xs text-amber-700">PDF créé sans logo : {logoError}</p>}
    </div>
  );
}
