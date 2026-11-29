import type { CustomerSummary, MeResponse, OFPClientOptions } from "./client.types.js";
export type { CustomerSummary, MeResponse, OFPClientOptions } from "./client.types.js";

export class OFPApiError extends Error {
  readonly status: number;
  readonly path: string;

  constructor(status: number, path: string, body: string) {
    super(`OFP ${path} -> HTTP ${status}: ${body}`);
    this.status = status;
    this.path = path;
    this.name = "OFPApiError";
  }
}

export class OFPClient {
  readonly opts: OFPClientOptions;

  constructor(opts: OFPClientOptions) {
    this.opts = opts;
  }

  private async get<T>(path: string): Promise<T> {
    const f = this.opts.fetch ?? fetch;
    const res = await f(`${this.opts.baseUrl}${path}`, {
      headers: { authorization: `Bearer ${this.opts.token}` },
    });
    if (!res.ok) throw new OFPApiError(res.status, path, await res.text().catch(() => ""));
    return res.json() as Promise<T>;
  }

  /** Identity + granted scopes for this install. */
  me(): Promise<MeResponse> {
    return this.get<MeResponse>("/api/plugin/v1/me");
  }

  /** List the org's customers (requires the customers:read scope). */
  customers(): Promise<CustomerSummary[]> {
    return this.get<CustomerSummary[]>("/api/plugin/v1/customers");
  }
}
