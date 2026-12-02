export type ImportKind = "customers" | "equipment";

/** Destination field -> zero-based column index, or null when not imported. */
export type ImportMapping = Record<string, number | null>;

export interface ImportRowIssue {
  /** One-based row number in the file, counting the header as row 1. */
  row: number;
  errors: string[];
}

export interface ImportDuplicate {
  row: number;
  reason: "in_file" | "existing";
  field: string;
  existingId?: string;
}

export interface ImportSummaryDTO {
  kind: ImportKind;
  headers: string[];
  mapping: ImportMapping;
  totalRows: number;
  validRows: number;
  invalid: ImportRowIssue[];
  duplicates: ImportDuplicate[];
  /** Rows written; 0 for a preview. */
  created: number;
  committed: boolean;
}
