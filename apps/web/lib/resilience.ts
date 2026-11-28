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
} from "@nnact/shared";

export type ResilientFetch = typeof fetch;

export type ResilienceEventDetail = {
  type: "retry" | "circuit-open" | "request-failed";
  method: string;
  path: string;
  attempt: number;
  elapsedMs: number;
  status?: number;
};

function safePath(url: string): string {
  try {
    return new URL(url, "http://localhost").pathname;
  } catch {
    return "unknown";
  }
}

function emitResilienceEvent(detail: ResilienceEventDetail): void {
  if (typeof window === "undefined" || typeof CustomEvent === "undefined") return;
  window.dispatchEvent(new CustomEvent("nnact:resilience", { detail }));
}

const BREAKER_OPTIONS = {
  failureThreshold: 5,
  windowMs: 30_000,
  cooldownMs: 30_000,
} as const;

const SIDE_EFFECT_SEGMENTS = new Set([
  "auth",
  "checkout",
  "pay",
  "email",
  "send",
  "upload",
  "ai",
  "webhook",
  "webhooks",
]);

const AGENT_OFFICE_SIDE_EFFECT_SEGMENTS = new Set([
  "run",
  "runs",
  "retry",
  "regenerate",
]);

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function resolveUrl(input: RequestInfo | URL): string {
  if (typeof input === "string") return input;
  if (typeof URL !== "undefined" && input instanceof URL) return input.toString();
  if (typeof Request !== "undefined" && input instanceof Request) return input.url;
  return String(input);
}

function originOf(url: string): string {
  try {
    return new URL(url, "http://localhost").origin;
  } catch {
    return "unknown";
  }
}

function pathSegments(url: string): string[] {
  try {
    return new URL(url, "http://localhost").pathname.toLowerCase().split("/").filter(Boolean);
  } catch {
    return url.toLowerCase().split("/").filter(Boolean);
  }
}

function isSideEffectingUrl(url: string): boolean {
  const segments = pathSegments(url);
  if (segments.some((segment) => SIDE_EFFECT_SEGMENTS.has(segment))) return true;
  if (!segments.includes("agent-office")) return false;
  return segments.some((segment) => AGENT_OFFICE_SIDE_EFFECT_SEGMENTS.has(segment));
}

function newIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function responseRetryAfterSeconds(response: Response): number | undefined {
  const header = response.headers.get("retry-after");
  if (!header) return undefined;
  const numeric = Number(header);
  if (Number.isFinite(numeric) && numeric >= 0) return numeric;
  const date = Date.parse(header);
  if (Number.isFinite(date)) return Math.max(0, Math.ceil((date - Date.now()) / 1_000));
  return undefined;
}

function wait(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isBreakerFailureStatus(status: number): boolean {
  return status === 408 || status === 429 || status >= 500;
}

function recordOutcome(breaker: CircuitBreaker, response: Response): void {
  if (isBreakerFailureStatus(response.status)) breaker.recordFailure();
  else breaker.recordSuccess();
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  return RESILIENCE_MESSAGES.network;
}

function circuitOpenResponse(): Response {
  const body = {
    error: RESILIENCE_MESSAGES.unavailable,
    status: 503,
    code: "CIRCUIT_OPEN",
    message: RESILIENCE_MESSAGES.unavailable,
    retryable: true,
    retryAfterSeconds: Math.ceil(BREAKER_OPTIONS.cooldownMs / 1_000),
  };
  return new Response(JSON.stringify(body), {
    status: 503,
    headers: {
      "content-type": "application/json",
      "retry-after": String(body.retryAfterSeconds),
    },
  });
}

export function createResilientFetch(
  globalFetch: typeof fetch = (input, init) => fetch(input, init),
): ResilientFetch {
  const breakers = new Map<string, CircuitBreaker>();

  const breakerFor = (url: string): CircuitBreaker => {
    const origin = originOf(url);
    let breaker = breakers.get(origin);
    if (!breaker) {
      breaker = createCircuitBreaker(BREAKER_OPTIONS);
      breakers.set(origin, breaker);
    }
    return breaker;
  };

  return async function resilientFetch(input, init) {
    const url = resolveUrl(input);
    const method = String(
      init?.method ?? (typeof Request !== "undefined" && input instanceof Request ? input.method : "GET"),
    ).toUpperCase();
    const breaker = breakerFor(url);
    if (!breaker.canRequest()) {
      emitResilienceEvent({ type: "circuit-open", method, path: safePath(url), attempt: 0, elapsedMs: 0 });
      return circuitOpenResponse();
    }

    const retryable = method === "GET"
      || method === "HEAD"
      || method === "OPTIONS"
      || (method === "POST" && !isSideEffectingUrl(url));

    const headers = new Headers(
      init?.headers ?? (typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined),
    );
    if (method === "POST" && retryable && !headers.has("Idempotency-Key")) {
      headers.set("Idempotency-Key", newIdempotencyKey());
    }
    const fetchInit: RequestInit = { ...init, headers };

    const started = Date.now();
    let attempt = 1;
    let honorRetryAfter = false;
    let lastResponse: Response | null = null;
    let lastError: unknown = null;

    for (;;) {
      if (attempt > 1 && !honorRetryAfter && Date.now() - started >= RETRY_POLICY.totalBudgetMs) {
        if (lastResponse) {
          recordOutcome(breaker, lastResponse);
          return lastResponse;
        }
        breaker.recordFailure();
        throw lastError;
      }

      let response: Response;
      try {
        response = await globalFetch(input, fetchInit);
      } catch (error) {
        lastError = error;
        lastResponse = null;
        const elapsed = Date.now() - started;
        if (
          isAbortError(error)
          || !retryable
          || !shouldRetryRequest(
            { code: "NETWORK_ERROR", message: errorMessage(error), retryable: true },
            attempt,
            elapsed,
          )
        ) {
          breaker.recordFailure();
          emitResilienceEvent({ type: "request-failed", method, path: safePath(url), attempt, elapsedMs: elapsed });
          throw error;
        }
        emitResilienceEvent({ type: "retry", method, path: safePath(url), attempt, elapsedMs: elapsed });
        await wait(retryDelayMs(attempt));
        honorRetryAfter = false;
        attempt += 1;
        continue;
      }

      lastResponse = response;
      lastError = null;
      const retryAfterSeconds = responseRetryAfterSeconds(response);
      const explicitDelay = retryAfterSeconds === undefined
        ? null
        : retryAfterMs({ retryAfterSeconds });
      const elapsed = Date.now() - started;
      if (
        !response.ok
        && retryable
        && shouldRetryRequest(
          { status: response.status, retryAfterSeconds },
          attempt,
          explicitDelay !== null ? 0 : elapsed,
        )
      ) {
        emitResilienceEvent({
          type: "retry",
          method,
          path: safePath(url),
          attempt,
          elapsedMs: elapsed,
          status: response.status,
        });
        honorRetryAfter = explicitDelay !== null;
        await wait(explicitDelay ?? retryDelayMs(attempt));
        attempt += 1;
        continue;
      }

      if (!response.ok) {
        emitResilienceEvent({
          type: "request-failed",
          method,
          path: safePath(url),
          attempt,
          elapsedMs: elapsed,
          status: response.status,
        });
      }
      recordOutcome(breaker, response);
      return response;
    }
  };
}

export function formatResilientError(error: unknown): ApiErrorFields {
  if (typeof error === "string") return parseApiErrorBody(0, error);
  if (error instanceof Error) return parseApiErrorBody(0, error.message);
  const record = asRecord(error);
  if (!record) return parseApiErrorBody(503, RESILIENCE_MESSAGES.server);
  const status = typeof record.status === "number" ? record.status : 0;
  return parseApiErrorBody(status, record.body ?? record.data ?? record);
}

export function resilienceToastMessage(error: unknown): string {
  const parsed = formatResilientError(error);
  const message = parsed.message ?? "";
  if (parsed.code === "CIRCUIT_OPEN") return RESILIENCE_MESSAGES.unavailable;
  if (parsed.status === 429 || parsed.code === "RATE_LIMITED") return RESILIENCE_MESSAGES.rateLimited;
  if (parsed.status === 408) return RESILIENCE_MESSAGES.timeout;
  if (typeof parsed.status === "number" && parsed.status >= 500) return RESILIENCE_MESSAGES.server;
  if (parsed.code === "NETWORK_ERROR" || /network|fetch/i.test(message)) return RESILIENCE_MESSAGES.network;
  return message || RESILIENCE_MESSAGES.server;
}
