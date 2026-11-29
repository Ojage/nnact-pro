import {
  CIRCUIT_BREAKER_POLICY,
  OFFLINE_QUEUE_POLICY,
  RETRY_POLICY,
  RESILIENCE_MESSAGES,
  createCircuitBreaker,
  parseApiErrorBody,
  retryAfterMs,
  retryDelayMs,
  shouldRetryRequest,
  type ApiErrorFields,
  type CircuitBreaker,
  type CircuitBreakerState,
  type RetryOptions,
  type RetryableError,
} from "@nnact/shared";

export type Connectivity = "online" | "degraded" | "offline";

export class ApiError extends Error implements RetryableError {
  readonly status: number;
  readonly code: string;
  readonly retryable: boolean;
  readonly retryAfterSeconds?: number;
  readonly requestId?: string;
  readonly fieldErrors?: Record<string, string[]>;
  readonly details?: unknown;

  constructor(fields: ApiErrorFields) {
    super(fields.message ?? RESILIENCE_MESSAGES.server);
    this.name = "ApiError";
    this.status = fields.status ?? 0;
    this.code = fields.code ?? "UNKNOWN";
    this.retryable = fields.retryable ?? false;
    this.retryAfterSeconds = fields.retryAfterSeconds;
    this.requestId = fields.requestId;
    this.fieldErrors = fields.fieldErrors;
    this.details = fields.details;
  }
}

export function isApiError(value: unknown): value is ApiError {
  return value instanceof ApiError;
}

export function parseApiError(status: number, body: unknown): ApiError {
  return new ApiError(parseApiErrorBody(status, body));
}

export async function apiErrorFromResponse(response: Response): Promise<ApiError> {
  const body = await response.text().catch(() => "");
  const fields = parseApiErrorBody(response.status, body);
  const header = response.headers?.get?.("retry-after");
  const retryAfterSeconds = header ? parseRetryAfterHeader(header) : undefined;
  return new ApiError({
    ...fields,
    retryAfterSeconds: fields.retryAfterSeconds ?? retryAfterSeconds,
  });
}

export function parseRetryAfterHeader(value: string | null | undefined, now = Date.now()): number | undefined {
  if (!value) return undefined;
  const text = value.trim();
  if (!text) return undefined;
  const seconds = Number(text);
  if (Number.isFinite(seconds) && seconds >= 0) return seconds;
  const at = Date.parse(text);
  if (!Number.isFinite(at)) return undefined;
  return Math.max(0, Math.ceil((at - now) / 1_000));
}

function isNetworkError(error: unknown): boolean {
  if (error instanceof TypeError) return true;
  if (!error || typeof error !== "object") return false;
  const candidate = error as { name?: unknown; message?: unknown };
  if (typeof candidate.name === "string" && ["AbortError", "TimeoutError", "NetworkError"].includes(candidate.name)) {
    return true;
  }
  return typeof candidate.message === "string"
    && /network request failed|failed to fetch|networkerror|load failed/i.test(candidate.message);
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (error instanceof Error) {
    const offline = isNetworkError(error);
    return new ApiError({
      status: offline ? 0 : undefined,
      code: offline ? "NETWORK_ERROR" : "UNKNOWN",
      message: error.message || (offline ? RESILIENCE_MESSAGES.network : RESILIENCE_MESSAGES.server),
      retryable: offline,
    });
  }
  return new ApiError({
    code: "UNKNOWN",
    message: typeof error === "string" && error ? error : RESILIENCE_MESSAGES.server,
    retryable: false,
  });
}

function toRetryableError(error: unknown): RetryableError {
  if (error instanceof ApiError) return error;
  if (isNetworkError(error)) return { retryable: true };
  if (error && typeof error === "object") {
    const candidate = error as Partial<RetryableError>;
    if (
      typeof candidate.status === "number"
      || typeof candidate.code === "string"
      || typeof candidate.retryable === "boolean"
    ) {
      return candidate;
    }
  }
  return { retryable: false };
}

export function isRetryableError(error: unknown): boolean {
  return shouldRetryRequest(toRetryableError(error), 1);
}

export function inferConnectivity(error: unknown): Connectivity {
  if (error instanceof ApiError) {
    if (error.code === "CIRCUIT_OPEN" || error.code === "ABORTED") return "degraded";
    if (error.status === 0 || error.code === "NETWORK_ERROR") return "offline";
    if ((RETRY_POLICY.retryStatuses as readonly number[]).includes(error.status)) return "degraded";
    return "online";
  }
  return isNetworkError(error) ? "offline" : "online";
}

function originOf(url: string): string {
  try {
    return new URL(url).origin;
  } catch {
    return "unknown";
  }
}

const circuits = new Map<string, CircuitBreaker>();

export function circuitFor(urlOrOrigin: string): CircuitBreaker {
  const origin = originOf(urlOrOrigin);
  let breaker = circuits.get(origin);
  if (!breaker) {
    breaker = createCircuitBreaker(CIRCUIT_BREAKER_POLICY);
    circuits.set(origin, breaker);
  }
  return breaker;
}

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

let lastFailure: ConnectionFailure | null = null;

export function noteFailure(error: unknown, url?: string): ConnectionFailure {
  const apiError = toApiError(error);
  const origin = originOf(url ?? "unknown");
  circuitFor(origin).recordFailure();
  lastFailure = {
    code: apiError.code,
    message: apiError.message,
    status: apiError.status,
    origin,
    connectivity: inferConnectivity(apiError),
    at: Date.now(),
  };
  return lastFailure;
}

export function noteSuccess(url?: string): void {
  const origin = originOf(url ?? "unknown");
  circuitFor(origin).recordSuccess();
  if (lastFailure?.origin === origin) lastFailure = null;
}

export function getConnectionSnapshot(): ConnectionSnapshot {
  return {
    connectivity: lastFailure?.connectivity ?? "online",
    failure: lastFailure ? { ...lastFailure } : null,
    observedAt: lastFailure?.at ?? 0,
    circuits: [...circuits.entries()].map(([origin, breaker]) => ({
      origin,
      ...breaker.snapshot(),
    })),
  };
}

export function clearConnectionSnapshot(): void {
  lastFailure = null;
}

export function resetResilienceState(): void {
  circuits.clear();
  lastFailure = null;
}

export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new ApiError({ code: "ABORTED", message: "Request canceled.", retryable: false }));
      return;
    }
    const onAbort = () => {
      clearTimeout(timer);
      reject(new ApiError({ code: "ABORTED", message: "Request canceled.", retryable: false }));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener?.("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener?.("abort", onAbort, { once: true });
  });
}

export interface RetryRunOptions extends RetryOptions {
  signal?: AbortSignal;
  random?: () => number;
  sleep?: (ms: number, signal?: AbortSignal) => Promise<void>;
  onRetry?: (error: unknown, attempt: number, delayMs: number) => void;
}

export async function retryWithBackoff<T>(
  operation: (attempt: number) => Promise<T>,
  options: RetryRunOptions = {},
): Promise<T> {
  const started = Date.now();
  const budget = options.totalBudgetMs ?? RETRY_POLICY.totalBudgetMs;
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await operation(attempt);
    } catch (error) {
      if (options.signal?.aborted) throw error;
      const retryable = toRetryableError(error);
      const elapsed = Date.now() - started;
      if (!shouldRetryRequest(retryable, attempt, elapsed, options)) throw error;
      const maxRetryAfterMs: number = options.maxRetryAfterMs ?? RETRY_POLICY.maxRetryAfterMs;
      const retryAfter = retryAfterMs(retryable, maxRetryAfterMs as typeof RETRY_POLICY.maxRetryAfterMs);
      const jitter = retryDelayMs(attempt, options.random, options);
      const delay = retryAfter === null ? jitter : Math.max(retryAfter, jitter);
      if (elapsed + delay >= budget) throw error;
      options.onRetry?.(error, attempt, delay);
      await (options.sleep ?? sleep)(delay, options.signal);
    }
  }
}

const AUTH_EXEMPT_POST_PATHS = ["/api/auth/refresh", "/api/auth/logout", "/api/v1/auth/refresh", "/api/v1/auth/logout"];

const SIDE_EFFECT_SEGMENTS = new Set([
  "auth",
  "checkout",
  "pay",
  "payment",
  "email",
  "send",
  "sms",
  "upload",
  "ai",
  "webhook",
  "webhooks",
  "regenerate",
  "retry",
]);

function isSafePost(url: string): boolean {
  try {
    const { pathname } = new URL(url);
    if (AUTH_EXEMPT_POST_PATHS.includes(pathname)) return true;
    const segments = pathname.toLowerCase().split("/").filter(Boolean);
    if (segments.some((segment) => SIDE_EFFECT_SEGMENTS.has(segment))) return false;
    return segments.includes("api");
  } catch {
    return false;
  }
}

function idempotencyKey(url: string, init: RequestInit | undefined, explicit: string | undefined): string {
  if (explicit) return explicit;
  const body = typeof init?.body === "string" ? init.body : init?.body ? JSON.stringify(init.body) : "";
  const source = `${(init?.method ?? "GET").toUpperCase()}:${url}:${body}`;
  let hash = 2_166_136_261;
  for (let index = 0; index < source.length; index += 1) {
    hash ^= source.charCodeAt(index);
    hash = Math.imul(hash, 16_777_619);
  }
  return `m-${(hash >>> 0).toString(16).padStart(8, "0")}`;
}

export interface ResilientFetchOptions extends RetryRunOptions {
  idempotencyKey?: string;
  idempotent?: boolean;
  timeoutMs?: number;
  retry?: boolean;
}

function expiresMessage(error: ApiError): string {
  if (error.status === 429 || error.code === "RATE_LIMITED") return RESILIENCE_MESSAGES.rateLimited;
  if (error.status === 0 || error.code === "NETWORK_ERROR") return RESILIENCE_MESSAGES.network;
  if (error.status >= 500) return RESILIENCE_MESSAGES.server;
  return RESILIENCE_MESSAGES.retryExhausted;
}

export async function resilientFetch(
  url: string,
  init?: RequestInit,
  options: ResilientFetchOptions = {},
): Promise<Response> {
  const method = (init?.method ?? "GET").toUpperCase();
  const attachKey = method === "POST"
    && Boolean(
      options.idempotencyKey
      || options.idempotent === true
      || (options.idempotent !== false && isSafePost(url)),
    );
  const key = attachKey ? idempotencyKey(url, init, options.idempotencyKey) : null;
  const timeoutMs = options.timeoutMs ?? RETRY_POLICY.totalBudgetMs;
  const origin = originOf(url);

  const attemptFetch = async (): Promise<Response> => {
    const breaker = circuitFor(origin);
    if (!breaker.canRequest()) {
      throw new ApiError({
        status: 503,
        code: "CIRCUIT_OPEN",
        message: RESILIENCE_MESSAGES.unavailable,
        retryable: false,
      });
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    const externalSignals = [options.signal, init?.signal].filter(Boolean) as AbortSignal[];
    const abort = () => controller.abort();
    for (const signal of externalSignals) signal.addEventListener?.("abort", abort, { once: true });

    try {
      const headers = new Headers(init?.headers ?? {});
      if (key) headers.set("Idempotency-Key", key);
      const response = await fetch(url, { ...init, headers, signal: controller.signal });
      if (externalSignals.some((signal) => signal.aborted)) {
        throw new ApiError({ code: "ABORTED", message: "Request canceled.", retryable: false });
      }
      if (response.status === 0) {
        throw new ApiError({
          status: 0,
          code: "NETWORK_ERROR",
          message: RESILIENCE_MESSAGES.network,
          retryable: true,
        });
      }

      const header = response.headers?.get?.("retry-after");
      const retryAfterSeconds = header ? parseRetryAfterHeader(header) : undefined;
      if (response.status === 408 || response.status === 429 || response.status >= 500) {
        const error = await apiErrorFromResponse(response);
        throw new ApiError({
          status: error.status,
          code: error.code,
          message: error.message,
          retryable: true,
          retryAfterSeconds: error.retryAfterSeconds ?? retryAfterSeconds,
          requestId: error.requestId,
          details: error.details,
        });
      }

      noteSuccess(origin);
      return response;
    } catch (error) {
      if (error instanceof ApiError && error.code === "ABORTED") throw error;
      const apiError = toApiError(error);
      noteFailure(apiError, origin);
      throw apiError;
    } finally {
      clearTimeout(timeout);
      for (const signal of externalSignals) signal.removeEventListener?.("abort", abort);
    }
  };

  if (options.retry === false) {
    return await attemptFetch();
  }

  try {
    return await retryWithBackoff(attemptFetch, options);
  } catch (error) {
    const apiError = toApiError(error);
    if (!isRetryableError(apiError)) throw apiError;
    throw new ApiError({
      status: apiError.status,
      code: apiError.code,
      message: expiresMessage(apiError),
      retryAfterSeconds: apiError.retryAfterSeconds,
      requestId: apiError.requestId,
      details: apiError.details,
    });
  }
}

export const OFFLINE_QUEUE_LIMIT = OFFLINE_QUEUE_POLICY.maxOperations;
