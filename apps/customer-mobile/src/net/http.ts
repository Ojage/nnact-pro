import {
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
} from "@nnact/shared";
import { getApiUrl } from "../env";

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

export class ApiError extends Error implements ApiErrorFields {
  readonly status?: number;
  readonly code: string;
  readonly retryable: boolean;
  readonly retryAfterSeconds?: number;
  readonly requestId?: string;
  readonly fieldErrors?: Record<string, string[]>;
  readonly details?: unknown;
  readonly kind: ApiErrorKind;

  constructor(fields: ApiErrorFields & { kind?: ApiErrorKind }) {
    super(fields.message ?? RESILIENCE_MESSAGES.server);
    this.name = "ApiError";
    this.status = fields.status;
    this.code = fields.code ?? "UNKNOWN";
    this.retryable = fields.retryable ?? false;
    this.retryAfterSeconds = fields.retryAfterSeconds;
    this.requestId = fields.requestId;
    this.fieldErrors = fields.fieldErrors;
    this.details = fields.details;
    this.kind = fields.kind ?? "http";
  }
}

export function isApiError(value: unknown): value is ApiError {
  return value instanceof ApiError;
}

export function isOfflineError(value: unknown): boolean {
  return isApiError(value) && (value.kind === "offline" || value.kind === "network" || value.kind === "timeout");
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

const DEFAULT_TIMEOUT_MS = 10_000;
const OFFLINE_FAILURE_THRESHOLD = 2;

let connection: NetworkSnapshot = {
  state: "online",
  online: true,
  degraded: false,
  consecutiveFailures: 0,
  lastSuccessAt: null,
  lastFailureAt: null,
};

const networkListeners = new Set<(snapshot: NetworkSnapshot) => void>();
const breakers = new Map<string, CircuitBreaker>();

function publishNetwork(): void {
  const snapshot = { ...connection };
  for (const listener of networkListeners) listener(snapshot);
}

export function getNetworkStatus(): NetworkSnapshot {
  return { ...connection };
}

export function subscribeNetworkStatus(listener: (snapshot: NetworkSnapshot) => void): () => void {
  networkListeners.add(listener);
  return () => {
    networkListeners.delete(listener);
  };
}

function recordSuccess(): void {
  connection = {
    ...connection,
    state: "online",
    online: true,
    degraded: false,
    consecutiveFailures: 0,
    lastSuccessAt: Date.now(),
  };
  publishNetwork();
}

function recordFailure(kind: "network" | "degraded"): void {
  const consecutiveFailures = kind === "network" ? connection.consecutiveFailures + 1 : connection.consecutiveFailures;
  const state: ConnectionState =
    kind === "network" && consecutiveFailures >= OFFLINE_FAILURE_THRESHOLD ? "offline" : "degraded";
  connection = {
    ...connection,
    state,
    online: state !== "offline",
    degraded: state === "degraded",
    consecutiveFailures,
    lastFailureAt: Date.now(),
  };
  publishNetwork();
}

function originOf(url: string): string {
  try {
    return new URL(url).origin;
  } catch {
    return "local";
  }
}

function breakerFor(url: string): CircuitBreaker {
  const origin = originOf(url);
  let breaker = breakers.get(origin);
  if (!breaker) {
    breaker = createCircuitBreaker();
    breakers.set(origin, breaker);
  }
  return breaker;
}

export function circuitStateFor(url?: string): CircuitBreakerState {
  return breakerFor(url ?? getApiUrl()).state;
}

function offlineError(): ApiError {
  return new ApiError({
    code: "OFFLINE",
    message: RESILIENCE_MESSAGES.network,
    retryable: true,
    kind: "offline",
  });
}

function circuitError(): ApiError {
  return new ApiError({
    code: "CIRCUIT_OPEN",
    message: RESILIENCE_MESSAGES.unavailable,
    retryable: false,
    kind: "circuit",
  });
}

function abortedError(): ApiError {
  return new ApiError({
    code: "ABORTED",
    message: "Request cancelled.",
    retryable: false,
    kind: "network",
  });
}

function timeoutError(): ApiError {
  return new ApiError({
    code: "TIMEOUT",
    message: RESILIENCE_MESSAGES.timeout,
    retryable: true,
    kind: "timeout",
  });
}

function networkError(details?: unknown): ApiError {
  return new ApiError({
    code: "NETWORK_ERROR",
    message: RESILIENCE_MESSAGES.network,
    retryable: true,
    kind: "network",
    details,
  });
}

function asApiError(value: unknown): ApiError {
  if (isApiError(value)) return value;
  if (value instanceof Error) {
    return new ApiError({
      code: "NETWORK_ERROR",
      message: RESILIENCE_MESSAGES.network,
      retryable: true,
      kind: "network",
      details: value.message,
    });
  }
  return networkError(value);
}

function parseRetryAfterHeader(value: string | null): number | undefined {
  if (!value) return undefined;
  const text = value.trim();
  if (!text) return undefined;
  const numeric = Number(text);
  if (Number.isFinite(numeric) && numeric >= 0) return numeric;
  const date = Date.parse(text);
  if (Number.isFinite(date)) return Math.max(0, Math.ceil((date - Date.now()) / 1000));
  return undefined;
}

function joinUrl(base: string, path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  return `${base.replace(/\/$/, "")}${path.startsWith("/") ? path : `/${path}`}`;
}

function retryAllowed(method: string, options: ApiFetchOptions): boolean {
  if (options.retries === false) return false;
  return method === "GET" || Boolean(options.idempotencyKey);
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timer);
      reject(abortedError());
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    if (signal) {
      if (signal.aborted) onAbort();
      else signal.addEventListener("abort", onAbort, { once: true });
    }
  });
}

async function fetchOnce(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  externalSignal?: AbortSignal,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const onAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort();
    else externalSignal.addEventListener("abort", onAbort, { once: true });
  }
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (error) {
    if (controller.signal.aborted && externalSignal?.aborted) throw abortedError();
    if (controller.signal.aborted) throw timeoutError();
    throw asApiError(error);
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener("abort", onAbort);
  }
}

async function parseSuccessBody<T>(response: Response): Promise<T> {
  const text = await response.text();
  if (!text.trim()) return undefined as T;
  try {
    return JSON.parse(text) as T;
  } catch {
    return text as T;
  }
}

async function waitForRetry(error: ApiError, attempt: number, started: number, options: ApiFetchOptions): Promise<boolean> {
  const budget = options.retryOptions?.totalBudgetMs ?? RETRY_POLICY.totalBudgetMs;
  const retryAfter = retryAfterMs(error);
  const delayMs = retryAfter ?? retryDelayMs(attempt, Math.random, options.retryOptions);
  const remaining = Math.max(0, budget - (Date.now() - started));
  await sleep(Math.min(delayMs, remaining), options.signal);
  return Date.now() - started < budget;
}

export async function apiFetch<T>(path: string, options: ApiFetchOptions = {}): Promise<T> {
  const method = (options.method ?? "GET").toUpperCase();
  const url = joinUrl(options.baseUrl ?? getApiUrl(), path);
  const breaker = breakerFor(url);
  const canRetry = retryAllowed(method, options);
  const started = Date.now();
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.idempotencyKey ? { "Idempotency-Key": options.idempotencyKey } : {}),
    ...(options.headers ?? {}),
  };
  const init: RequestInit = { method, headers };
  if (options.body !== undefined && method !== "GET" && method !== "HEAD") {
    init.body = typeof options.body === "string" ? options.body : JSON.stringify(options.body);
  }

  if (connection.state === "offline") throw offlineError();

  let lastError: ApiError | null = null;
  const maxAttempts = options.retryOptions?.maxAttempts ?? RETRY_POLICY.maxAttempts;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    if (!breaker.canRequest()) {
      recordFailure("degraded");
      throw circuitError();
    }

    let response: Response;
    try {
      response = await fetchOnce(url, init, timeoutMs, options.signal);
    } catch (error) {
      const apiError = asApiError(error);
      lastError = apiError;
      if (apiError.kind === "network" || apiError.kind === "timeout") {
        breaker.recordFailure();
        recordFailure("network");
      } else if (apiError.kind !== "circuit") {
        recordFailure("degraded");
      }
      if (!canRetry || !shouldRetryRequest(apiError, attempt, Date.now() - started, options.retryOptions)) break;
      if (!(await waitForRetry(apiError, attempt, started, options))) break;
      continue;
    }

    if (!response.ok) {
      const body = await response.text().catch(() => "");
      const fields = parseApiErrorBody(response.status, body);
      const retryAfterHeader = parseRetryAfterHeader(response.headers.get("retry-after"));
      if (retryAfterHeader !== undefined && fields.retryAfterSeconds === undefined) {
        fields.retryAfterSeconds = retryAfterHeader;
      }
      const apiError = new ApiError({ ...fields, kind: "http" });
      lastError = apiError;
      if (response.status >= 500 || response.status === 429) {
        breaker.recordFailure();
        recordFailure("degraded");
      } else {
        breaker.recordSuccess();
      }
      if (!canRetry || !shouldRetryRequest(apiError, attempt, Date.now() - started, options.retryOptions)) break;
      if (!(await waitForRetry(apiError, attempt, started, options))) break;
      continue;
    }

    breaker.recordSuccess();
    recordSuccess();
    return await parseSuccessBody<T>(response);
  }

  throw lastError ?? networkError();
}

export async function networkProbe(timeoutMs = 3_000): Promise<boolean> {
  try {
    await fetchOnce(`${getApiUrl().replace(/\/$/, "")}/`, { method: "GET" }, timeoutMs);
    recordSuccess();
    return true;
  } catch (error) {
    const apiError = asApiError(error);
    if (apiError.kind === "http") {
      recordSuccess();
      return true;
    }
    recordFailure("network");
    return false;
  }
}

export function stableIdempotencyKey(...parts: unknown[]): string {
  const input = parts
    .map((part) => (typeof part === "string" ? part : JSON.stringify(part ?? null)))
    .join("|");
  let hash = 0x811c9dc5;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return `idem_${(hash >>> 0).toString(16)}_${input.length.toString(16)}`;
}

export function clientRequestId(prefix = "op"): string {
  const uuid = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto?.randomUUID?.();
  return `${prefix}_${uuid ?? `${Date.now().toString(36)}_${Math.random().toString(36).slice(2)}`}`;
}
