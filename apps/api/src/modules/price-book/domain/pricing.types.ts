export interface ObservationLike {
  id?: string;
  amountCents: number;
  status: "pending" | "confirmed";
  source: "receipt" | "manual" | "historical";
  observedAt: Date | string;
  confidence?: number | null;
}

export interface AliasLike {
  id?: string;
  canonicalName?: string;
  name?: string;
  aliases: { en?: string[]; fr?: string[] } | null;
}

export interface SelectionValidation {
  errors: string[];
  valid: boolean;
}
