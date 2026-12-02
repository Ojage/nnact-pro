// Typed client for the OFP inbound plugin API (/api/plugin/v1/*). A plugin
// authenticates with the per-install scoped token it was issued at install.
export interface OFPClientOptions {
  /** OFP API base, e.g. "https://app.example.com" or "http://localhost:3003". */
  baseUrl: string;
  /** The install's scoped token (NNP…). */
  token: string;
  /** Injectable for tests; defaults to global fetch. */
  fetch?: typeof fetch;
}

export interface MeResponse {
  orgId: string;
  installId: string | null;
  scopes: string[];
}

export interface CustomerSummary {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
}
