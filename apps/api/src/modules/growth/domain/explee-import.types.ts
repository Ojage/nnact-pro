// Read-only Explee import adapter — preview or import prospects without write-back.
export interface ExpleeProspectRow {
  companyName: string;
  email?: string;
  phone?: string;
  websiteDomain?: string;
  industry?: string;
  city?: string;
  notes?: string;
}

export interface ExpleeFetchResult {
  rows: ExpleeProspectRow[];
  source: "api" | "fixture" | "unconfigured";
  error?: string;
}
