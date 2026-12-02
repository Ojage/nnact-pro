import type { RetryOptions } from "@nnact/shared";

export type ApiErrorKind = "http" | "network" | "timeout" | "offline" | "circuit";

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type ConnectionState = "online" | "degraded" | "offline";

export interface NetworkSnapshot {
  state: ConnectionState;
  online: boolean;
  degraded: boolean;
  consecutiveFailures: number;
  lastSuccessAt: number | null;
  lastFailureAt: number | null;
}

export interface ApiFetchOptions {
  method?: HttpMethod | string;
  body?: unknown;
  headers?: Record<string, string>;
  baseUrl?: string;
  timeoutMs?: number;
  retries?: boolean;
  idempotencyKey?: string;
  retryOptions?: RetryOptions;
  signal?: AbortSignal;
}
