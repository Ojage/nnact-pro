// Spreadsheet import helpers (ONB-05): CSV parsing and column mapping that
// the API and the console share. Pure functions only. Spreadsheets exported
// from Excel or LibreOffice as CSV, with ',' or ';' separators, are accepted.
import type { ImportKind, ImportMapping } from "./spreadsheet-import.types.js";
export type { ImportDuplicate, ImportKind, ImportMapping, ImportRowIssue, ImportSummaryDTO } from "./spreadsheet-import.types.js";

export const IMPORT_LIMITS = { maxBytes: 2 * 1024 * 1024, maxRows: 5_000 } as const;

export const IMPORT_FIELDS: Record<ImportKind, readonly string[]> = {
  customers: ["name", "phone", "email", "company", "address", "notes"],
  equipment: ["customer", "customerPhone", "type", "make", "model", "serialNumber", "capacity", "notes"],
};

const SYNONYMS: Record<string, readonly string[]> = {
  name: ["name", "nom", "client", "customer", "customer name", "nom du client", "full name"],
  phone: ["phone", "téléphone", "telephone", "tel", "mobile", "numéro", "numero", "contact"],
  email: ["email", "e-mail", "mail", "courriel"],
  company: ["company", "entreprise", "société", "societe", "business"],
  address: ["address", "adresse", "location", "quartier", "localisation"],
  notes: ["notes", "note", "remarques", "commentaire", "comments"],
  customer: ["customer", "client", "nom du client", "customer name"],
  customerPhone: ["customer phone", "téléphone client", "telephone client", "phone", "téléphone"],
  type: ["type", "equipment", "équipement", "equipement", "appareil"],
  make: ["make", "brand", "marque"],
  model: ["model", "modèle", "modele"],
  serialNumber: ["serial", "serial number", "numéro de série", "numero de serie", "n° série", "sn"],
  capacity: ["capacity", "capacité", "capacite", "btu", "puissance"],
};

function normalizeHeader(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

/** RFC 4180 CSV: quoted fields, doubled quotes, CRLF or LF, an optional BOM; ',' or ';' detected from the header. */
export function parseCsv(text: string): string[][] {
  const source = text.replace(/^﻿/, "");
  const firstLine = source.split(/\r?\n/, 1)[0] ?? "";
  const delimiter = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < source.length; i++) {
    const char = source[i]!;
    if (quoted) {
      if (char === '"') {
        if (source[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += char;
      continue;
    }
    if (char === '"' && field === "") quoted = true;
    else if (char === delimiter) {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && source[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += char;
  }
  if (field !== "" || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((cells) => cells.some((cell) => cell.trim() !== ""));
}

/** Guesses which column feeds which field from the header row (English and French names). */
export function suggestMapping(headers: string[], kind: ImportKind): ImportMapping {
  const normalized = headers.map(normalizeHeader);
  const used = new Set<number>();
  const mapping: ImportMapping = {};
  for (const field of IMPORT_FIELDS[kind]) {
    const candidates = SYNONYMS[field] ?? [field.toLowerCase()];
    const index = normalized.findIndex((header, position) => !used.has(position) && candidates.includes(header));
    mapping[field] = index >= 0 ? index : null;
    if (index >= 0) used.add(index);
  }
  return mapping;
}

export function cellOf(cells: string[], mapping: ImportMapping, field: string): string {
  const index = mapping[field];
  return index === null || index === undefined ? "" : (cells[index] ?? "").trim();
}
