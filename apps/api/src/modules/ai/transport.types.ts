export interface HttpFormOptions {
  fields?: Record<string, string>;
  file?: { name: string; fileName: string; contentType: string; data: Uint8Array };
  headers?: Record<string, string>;
  timeoutMs?: number;
  signal?: AbortSignal;
}

export interface HttpJsonOptions {
  method?: "GET" | "POST";
  headers?: Record<string, string>;
  body?: unknown;
  timeoutMs?: number;
  signal?: AbortSignal;
}

export interface HttpResponse {
  status: number;
  json: unknown;
}
