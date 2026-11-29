export const RETRY_POLICY = {
  maxAttempts: 3,
  baseDelayMs: 250,
  maxDelayMs: 2_000,
  totalBudgetMs: 8_000,
  maxRetryAfterMs: 10_000,
  retryStatuses: [408, 429, 502, 503, 504],
} as const;

export const CIRCUIT_BREAKER_POLICY = {
  failureThreshold: 5,
  windowMs: 30_000,
  cooldownMs: 30_000,
  halfOpenProbes: 1,
} as const;

export const LOADING_POLICY = {
  spinnerDelayMs: 200,
  minVisibleMs: 500,
  slowAfterMs: 3_000,
} as const;

export const OFFLINE_QUEUE_POLICY = {
  maxOperations: 100,
  ttlMs: 7 * 24 * 60 * 60 * 1_000,
  concurrency: 1,
} as const;

export const SSE_POLICY = {
  retryFromPollingMs: 60_000,
  errorsBeforePolling: 3,
  pollMs: 15_000,
} as const;

export const RESILIENCE_MESSAGES = {
  network: "Connection lost. Check your connection and try again.",
  timeout: "The request took too long. Try again.",
  retryExhausted: "We couldn't complete that request after several attempts. Try again.",
  rateLimited: "Too many requests. Wait a moment and try again.",
  server: "Something went wrong on our side. Try again.",
  unavailable: "This service is temporarily unavailable. We'll try again shortly.",
  offlineQueued: "You're offline. We saved this change and will sync it when you're back online.",
  offlineCached: "You're offline. Showing the last saved information.",
  syncComplete: "All changes are up to date.",
  conflict: "This item changed while you were away. Refresh and review before trying again.",
  permission: "You don't have permission to do that.",
  notFound: "That item could not be found. It may have been removed.",
  validation: "Check the highlighted details and try again.",
  success: "Done.",
  queued: "Saved. It will sync when you're back online.",
} as const;

export type CircuitBreakerState = "closed" | "open" | "half-open";

export interface RetryOptions {
  maxAttempts?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  totalBudgetMs?: number;
  maxRetryAfterMs?: number;
  retryStatuses?: readonly number[];
}

export interface RetryableError {
  code?: string;
  message?: string;
  status?: number;
  retryable?: boolean;
  retryAfterSeconds?: number;
  requestId?: string;
  details?: unknown;
}


const NON_RETRYABLE_CODES = new Set([
  "CIRCUIT_OPEN",
  "PERMISSION_DENIED",
  "UNAUTHENTICATED",
  "VALIDATION_FAILED",
  "BAD_REQUEST",
  "NOT_FOUND",
  "CONFLICT",
]);

function retryStatuses(options: RetryOptions): readonly number[] {
  return options.retryStatuses ?? RETRY_POLICY.retryStatuses;
}

export function shouldRetryRequest(
  error: RetryableError,
  attempt: number,
  elapsedMs = 0,
  options: RetryOptions = {},
): boolean {
  const maxAttempts = options.maxAttempts ?? RETRY_POLICY.maxAttempts;
  const totalBudgetMs = options.totalBudgetMs ?? RETRY_POLICY.totalBudgetMs;
  if (attempt >= maxAttempts || elapsedMs >= totalBudgetMs) return false;
  if (error.code && NON_RETRYABLE_CODES.has(error.code)) return false;
  if (typeof error.status === "number") {
    if ((retryStatuses(options) as readonly number[]).includes(error.status)) return true;
    if (error.status >= 400) return false;
    return true;
  }
  if (error.retryable === true) return true;
  if (error.retryable === false) return false;
  return true;
}

export function retryDelayMs(attempt: number, random = Math.random, options: RetryOptions = {}): number {
  const base = options.baseDelayMs ?? RETRY_POLICY.baseDelayMs;
  const cap = options.maxDelayMs ?? RETRY_POLICY.maxDelayMs;
  const exponent = Math.max(0, attempt - 1);
  const ceiling = Math.min(cap, base * 2 ** exponent);
  const sample = Math.min(1, Math.max(0, random()));
  return Math.round(sample * ceiling);
}

export function retryAfterMs(error: RetryableError, maxMs = RETRY_POLICY.maxRetryAfterMs): number | null {
  const retryAfterSeconds = error.retryAfterSeconds;
  if (typeof retryAfterSeconds !== "number" || !Number.isFinite(retryAfterSeconds) || retryAfterSeconds < 0) {
    return null;
  }
  return Math.min(maxMs, Math.ceil(retryAfterSeconds * 1_000));
}

export interface CircuitBreakerOptions {
  failureThreshold?: number;
  windowMs?: number;
  cooldownMs?: number;
  halfOpenProbes?: number;
}

export class CircuitBreaker {
  private stateValue: CircuitBreakerState = "closed";
  private failures: number[] = [];
  private openedAt = 0;
  private probes = 0;
  private readonly options: CircuitBreakerOptions;
  private readonly clock: () => number;

  constructor(options: CircuitBreakerOptions = {}, clock: () => number = Date.now) {
    this.options = options;
    this.clock = clock;
  }

  get state(): CircuitBreakerState {
    this.refreshHalfOpen();
    return this.stateValue;
  }

  get failureCount(): number {
    this.pruneFailures();
    return this.failures.length;
  }

  canRequest(): boolean {
    this.refreshHalfOpen();
    if (this.stateValue === "closed") return true;
    if (this.stateValue === "open") return false;
    if (this.probes < (this.options.halfOpenProbes ?? CIRCUIT_BREAKER_POLICY.halfOpenProbes)) {
      this.probes += 1;
      return true;
    }
    return false;
  }

  recordSuccess(): void {
    this.failures = [];
    this.openedAt = 0;
    this.probes = 0;
    this.stateValue = "closed";
  }

  recordFailure(): void {
    const now = this.clock();
    if (this.stateValue === "half-open") {
      this.open(now);
      return;
    }
    this.failures.push(now);
    this.pruneFailures();
    if (this.failures.length >= (this.options.failureThreshold ?? CIRCUIT_BREAKER_POLICY.failureThreshold)) {
      this.open(now);
    }
  }

  snapshot(): { state: CircuitBreakerState; failures: number; openedAt: number } {
    return { state: this.state, failures: this.failureCount, openedAt: this.openedAt };
  }

  private open(now: number): void {
    this.stateValue = "open";
    this.openedAt = now;
    this.probes = 0;
  }

  private refreshHalfOpen(): void {
    if (this.stateValue !== "open") return;
    const cooldown = this.options.cooldownMs ?? CIRCUIT_BREAKER_POLICY.cooldownMs;
    if (this.clock() - this.openedAt >= cooldown) {
      this.stateValue = "half-open";
      this.probes = 0;
    }
  }

  private pruneFailures(): void {
    const windowMs = this.options.windowMs ?? CIRCUIT_BREAKER_POLICY.windowMs;
    const cutoff = this.clock() - windowMs;
    this.failures = this.failures.filter((timestamp) => timestamp > cutoff);
  }
}

export function createCircuitBreaker(options: CircuitBreakerOptions = {}, clock?: () => number): CircuitBreaker {
  return clock ? new CircuitBreaker(options, clock) : new CircuitBreaker(options);
}
