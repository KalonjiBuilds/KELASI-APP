import { NextResponse } from "next/server";
import { verifyReportCard } from "@/lib/report-card-verification";

export async function GET(request: Request) {
  const code = new URL(request.url).searchParams.get("code")?.trim() ?? "";
  if (!code || code.length > 200) return NextResponse.json({ error: "Code de vérification invalide." }, { status: 400 });
  const report = await verifyReportCard(code);
  if (!report) return NextResponse.json({ error: "Bulletin introuvable ou non publié." }, { status: 404 });
  return NextResponse.json({ verified: true, report });
}
