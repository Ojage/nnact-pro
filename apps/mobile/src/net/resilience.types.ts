import type { CircuitBreakerState, RetryOptions } from "@nnact/shared";

export type Connectivity = "online" | "degraded" | "offline";

export interface ConnectionFailure {
  code: string;
  message: string;
  status: number;
  origin: string;
  connectivity: Connectivity;
  at: number;
}

export interface CircuitSnapshot {
  origin: string;
  state: CircuitBreakerState;
  failures: number;
  openedAt: number;
}

export interface ConnectionSnapshot {
  connectivity: Connectivity;
  failure: ConnectionFailure | null;
  observedAt: number;
  circuits: CircuitSnapshot[];
}

export interface RetryRunOptions extends RetryOptions {
  signal?: AbortSignal;
  random?: () => number;
  sleep?: (ms: number, signal?: AbortSignal) => Promise<void>;
  onRetry?: (error: unknown, attempt: number, delayMs: number) => void;
}

export interface ResilientFetchOptions extends RetryRunOptions {
  idempotencyKey?: string;
  idempotent?: boolean;
  timeoutMs?: number;
  retry?: boolean;
}
