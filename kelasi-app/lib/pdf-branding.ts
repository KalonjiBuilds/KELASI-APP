export type PdfLogo = {
  dataUrl: string;
  format: "PNG" | "JPEG";
};

export async function fetchPdfLogo(url: string): Promise<PdfLogo> {
  const response = await fetch(url, { mode: "cors" });
  if (!response.ok) throw new Error("Le serveur du logo a refusé la requête.");

  const contentType = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  const format = contentType === "image/png" ? "PNG" : contentType === "image/jpeg" ? "JPEG" : null;
  if (!format) throw new Error("Le logo PDF doit être fourni en PNG ou JPEG avec un accès CORS.");

  const blob = await response.blob();
  if (blob.size > 1_000_000) throw new Error("Le logo PDF ne peut pas dépasser 1 Mo.");

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === "string"
      ? resolve(reader.result)
      : reject(new Error("Lecture du logo impossible."));
    reader.onerror = () => reject(new Error("Lecture du logo impossible."));
    reader.readAsDataURL(blob);
  });

  return { dataUrl, format };
}

export function hexToRgb(hex: string): [number, number, number] {
  return [
    Number.parseInt(hex.slice(1, 3), 16),
    Number.parseInt(hex.slice(3, 5), 16),
    Number.parseInt(hex.slice(5, 7), 16),
  ];
}
