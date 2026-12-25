export type StudentImportRow = {
  line: number;
  firstName: string;
  lastName: string;
  enrollment: string;
  className: string;
};

export type StudentCsvParseResult = {
  rows: StudentImportRow[];
  errors: string[];
};

function detectDelimiter(source: string) {
  let commas = 0;
  let semicolons = 0;
  let quoted = false;
  for (let index = 0; index < source.length && source[index] !== "\n" && source[index] !== "\r"; index += 1) {
    if (source[index] === "\"") {
      if (quoted && source[index + 1] === "\"") index += 1;
      else quoted = !quoted;
    } else if (!quoted && source[index] === ",") commas += 1;
    else if (!quoted && source[index] === ";") semicolons += 1;
  }
  return semicolons > commas ? ";" : ",";
}

function parseRecords(source: string, delimiter: string) {
  const records: string[][] = [];
  const errors: string[] = [];
  let record: string[] = [];
  let field = "";
  let quoted = false;

  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];
    if (quoted) {
      if (character === "\"" && source[index + 1] === "\"") {
        field += "\"";
        index += 1;
      } else if (character === "\"") {
        quoted = false;
      } else {
        field += character;
      }
    } else if (character === "\"" && field.length === 0) {
      quoted = true;
    } else if (character === delimiter) {
      record.push(field);
      field = "";
    } else if (character === "\n" || character === "\r") {
      if (character === "\r" && source[index + 1] === "\n") index += 1;
      record.push(field);
      if (record.some((value) => value.trim())) records.push(record);
      record = [];
      field = "";
    } else if (character === "\"") {
      errors.push("Guillemet inattendu dans le fichier CSV.");
      return { records, errors };
    } else {
      field += character;
    }
  }

  if (quoted) errors.push("Une cellule entre guillemets n’est pas terminée.");
  else {
    record.push(field);
    if (record.some((value) => value.trim())) records.push(record);
  }
  return { records, errors };
}

function normalizeHeader(value: string) {
  return value.trim().replace(/^\uFEFF/, "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

export function parseStudentCsv(input: string): StudentCsvParseResult {
  if (new TextEncoder().encode(input).byteLength > 1_000_000) {
    return { rows: [], errors: ["Le fichier CSV dépasse la limite de 1 Mo."] };
  }
  const { records, errors } = parseRecords(input, detectDelimiter(input));
  if (errors.length) return { rows: [], errors };
  if (records.length < 2) return { rows: [], errors: ["Le fichier doit contenir un en-tête et au moins un élève."] };

  const headers = records[0].map(normalizeHeader);
  const requiredHeaders = ["prenom", "nom", "matricule", "classe"];
  if (headers.length !== requiredHeaders.length || requiredHeaders.some((header) => !headers.includes(header))) {
    return { rows: [], errors: ["L’en-tête doit contenir les colonnes prénom, nom, matricule et classe."] };
  }
  if (records.length > 501) return { rows: [], errors: ["Un import est limité à 500 élèves."] };

  const indexes = Object.fromEntries(requiredHeaders.map((header) => [header, headers.indexOf(header)]));
  const rows = records.slice(1).map((record, index) => ({
    line: index + 2,
    firstName: record[indexes.prenom]?.trim() ?? "",
    lastName: record[indexes.nom]?.trim() ?? "",
    enrollment: record[indexes.matricule]?.trim() ?? "",
    className: record[indexes.classe]?.trim() ?? "",
  }));
  const invalidRows = rows.filter((row) => Object.values(row).some((value) => typeof value === "string" && !value));
  return {
    rows,
    errors: invalidRows.map((row) => `Ligne ${row.line} : une ou plusieurs cellules sont vides.`),
  };
}

export function classDisplayName(promotionName: string, optionName: string | null, subdivision: string | null) {
  return [promotionName, optionName, subdivision].filter(Boolean).join(" ");
}
