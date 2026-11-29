export interface OptionLike {
  id: string;
  label: string;
  total: number;
  pricing?: { total?: number } | null;
  lines: Array<{ description: string; quantity: number; unitPrice: number; unit?: string | null }>;
}

export interface EstimateScopeInput {
  options: OptionLike[];
  scope?: string | null;
  jobDescription?: string | null;
}

export interface EstimateChecks {
  identicalOptions: boolean;
  identicalOptionMessage: string;
  scopeGaps: string[];
}
