export type DuplicateField = "EMAIL" | "DOMAIN" | "PHONE" | "COMPANY";

export interface DuplicateCandidate {
  id: string;
  companyName: string;
  websiteDomain?: string | null;
  contacts?: Array<{ kind: string; value: string; normalizedValue?: string | null }>;
}

export interface DuplicateMatch {
  id: string;
  companyName: string;
  websiteDomain?: string | null;
  matchedOn: DuplicateField;
  /** 0–100; higher is a stronger signal that the records are the same entity. */
  score: number;
}
