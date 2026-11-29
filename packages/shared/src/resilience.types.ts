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

export interface CircuitBreakerOptions {
  failureThreshold?: number;
  windowMs?: number;
  cooldownMs?: number;
  halfOpenProbes?: number;
}
