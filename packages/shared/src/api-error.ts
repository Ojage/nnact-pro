export interface ApiErrorFields {
  status?: number;
  code?: string;
  message?: string;
  retryable?: boolean;
  retryAfterSeconds?: number;
  requestId?: string;
  fieldErrors?: Record<string, string[]>;
  details?: unknown;
}

const RETRYABLE_STATUS_CODES = [408, 429, 502, 503, 504] as const;

export function isRetryableStatus(status?: number): boolean {
  return typeof status === "number" && (RETRYABLE_STATUS_CODES as readonly number[]).includes(status);
}

export function statusFallbackCode(status?: number): string {
  if (status === 400) return "BAD_REQUEST";
  if (status === 401) return "UNAUTHENTICATED";
  if (status === 403) return "PERMISSION_DENIED";
  if (status === 404) return "NOT_FOUND";
  if (status === 409) return "CONFLICT";
  if (status === 422) return "VALIDATION_FAILED";
  if (status === 429) return "RATE_LIMITED";
  if (typeof status === "number" && status >= 500) return "INTERNAL";
  return "UNKNOWN";
}

function statusFallback(status: number): string {
  if (status === 400) return "The request was not valid. Please check your input and try again.";
  if (status === 401) return "Your sign-in is no longer valid. Please sign in again.";
  if (status === 403) return "You don't have permission to do that.";
  if (status === 404) return "That item could not be found. It may have been removed.";
  if (status === 409) return "This conflicts with existing data. Please refresh and try again.";
  if (status === 422) return "Some of the details you entered are invalid. Please review them and try again.";
  if (status === 429) return "Too many requests. Please wait a moment and try again.";
  if (status >= 500) return "The server hit an unexpected error. Please try again in a moment.";
  return "The request failed. Please try again.";
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function nonEmptyString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function parseRetryAfter(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value) && value >= 0) return value;
  const text = nonEmptyString(value);
  if (!text) return undefined;
  const numeric = Number(text);
  if (Number.isFinite(numeric) && numeric >= 0) return numeric;
  const date = Date.parse(text);
  if (Number.isFinite(date)) return Math.max(0, Math.ceil((date - Date.now()) / 1000));
  return undefined;
}

function parseFieldErrors(value: unknown): Record<string, string[]> | undefined {
  const record = asRecord(value);
  if (!record) return undefined;
  const result: Record<string, string[]> = {};
  for (const [key, entry] of Object.entries(record)) {
    if (typeof entry === "string" && entry.trim()) result[key] = [entry.trim()];
    else if (Array.isArray(entry)) {
      const messages = entry.filter((item): item is string => typeof item === "string" && Boolean(item.trim()));
      if (messages.length) result[key] = messages;
    }
  }
  return Object.keys(result).length ? result : undefined;
}

export function parseApiErrorBody(status: number, body: unknown): ApiErrorFields {
  let value = body;
  if (typeof value === "string") {
    const text = value.replace(/^\d+:\s*/, "").trim();
    try {
      value = JSON.parse(text);
    } catch {
      return { status, message: text || statusFallback(status), code: statusFallbackCode(status), retryable: isRetryableStatus(status) };
    }
  }

  const record = asRecord(value);
  if (!record) {
    return { status, message: statusFallback(status), code: statusFallbackCode(status), retryable: isRetryableStatus(status) };
  }

  const message = nonEmptyString(record.message) ?? nonEmptyString(record.error) ?? statusFallback(status);
  const code = nonEmptyString(record.code)
    ?? nonEmptyString(record.error)
    ?? statusFallbackCode(status);
  const retryAfterSeconds = parseRetryAfter(record.retryAfterSeconds ?? record.retryAfter);
  const fieldErrors = parseFieldErrors(record.fieldErrors ?? record.details ?? record.issues);

  return {
    status,
    code,
    message,
    retryable: typeof record.retryable === "boolean" ? record.retryable : isRetryableStatus(status),
    retryAfterSeconds,
    requestId: nonEmptyString(record.requestId) ?? nonEmptyString(record.requestID),
    fieldErrors,
    details: record.details,
  };
}

export function apiErrorMessage(status: number, body: string): string {
  return parseApiErrorBody(status, body).message ?? statusFallback(status);
}
