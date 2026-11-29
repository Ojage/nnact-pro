import { createHash, randomUUID } from "node:crypto";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import {
  RESILIENCE_MESSAGES,
  isRetryableStatus,
  parseApiErrorBody,
  retryAfterMs,
  statusFallbackCode,
} from "@nnact/shared";

const IDEMPOTENCY_TTL_MS = 24 * 60 * 60 * 1_000;
const MAX_CACHE_BODY_BYTES = 1_048_576;
const MAX_CACHE_ENTRIES = 5_000;
const REPLAY_HEADERS = ["content-type", "cache-control", "location", "etag"] as const;
const VALID_REQUEST_ID = /^[A-Za-z0-9._:-]{1,128}$/;

interface CachedResponse {
  statusCode: number;
  headers: Record<string, string>;
  body: string;
  expiresAt: number;
}

interface ErrorWithExtras {
  statusCode?: number;
  code?: string;
  message?: string;
  retryable?: boolean;
  retryAfterSeconds?: number;
  retryAfter?: number | string;
  requestId?: string;
  fieldErrors?: Record<string, string[]>;
  details?: unknown;
  validation?: Array<{ instancePath?: string; message?: string; params?: { missingProperty?: string } }>;
}

const requestIds = new WeakMap<FastifyRequest, string>();
const idempotencyKeys = new WeakMap<FastifyRequest, string | null>();
const responses = new Map<string, CachedResponse>();
let lastPruneAt = 0;

export interface StandardErrorFields {
  status: number;
  message?: string;
  code?: string;
  retryable?: boolean;
  retryAfterSeconds?: number;
  requestId?: string;
  fieldErrors?: Record<string, string[]>;
  details?: unknown;
}

export interface StandardErrorBody {
  error: string;
  code: string;
  retryable: boolean;
  requestId?: string;
  retryAfterSeconds?: number;
  fieldErrors?: Record<string, string[]>;
  details?: unknown;
}

function normalizeStatus(value: unknown): number {
  return typeof value === "number" && Number.isInteger(value) && value >= 400 && value <= 599 ? value : 500;
}

function sanitizeCode(value: string | undefined, status: number): string {
  if (!value || value.startsWith("FST_")) return statusFallbackCode(status);
  return /^[A-Za-z][A-Za-z0-9_.-]*$/.test(value) ? value : statusFallbackCode(status);
}

function safeDetails(value: unknown): unknown {
  if (!value || typeof value !== "object" || "stack" in value) return undefined;
  return value;
}

export function standardError(fields: StandardErrorFields): StandardErrorBody {
  const status = normalizeStatus(fields.status);
  const parsed = parseApiErrorBody(status, {
    message: fields.message,
    code: fields.code,
    retryable: fields.retryable,
    retryAfterSeconds: fields.retryAfterSeconds,
    requestId: fields.requestId,
    fieldErrors: fields.fieldErrors,
    details: fields.details,
  });
  const body: StandardErrorBody = {
    error: parsed.message ?? RESILIENCE_MESSAGES.server,
    code: sanitizeCode(parsed.code, status),
    retryable: parsed.retryable ?? isRetryableStatus(status),
  };
  if (parsed.requestId) body.requestId = parsed.requestId;
  if (typeof parsed.retryAfterSeconds === "number") body.retryAfterSeconds = parsed.retryAfterSeconds;
  if (parsed.fieldErrors && Object.keys(parsed.fieldErrors).length) body.fieldErrors = parsed.fieldErrors;
  const details = safeDetails(parsed.details);
  if (details !== undefined) body.details = details;
  return body;
}

export function standardErrorFromBody(status: number, body: unknown, requestId?: string): StandardErrorBody {
  const parsed = parseApiErrorBody(normalizeStatus(status), body);
  return standardError({
    status,
    message: parsed.message,
    code: parsed.code,
    retryable: parsed.retryable,
    retryAfterSeconds: parsed.retryAfterSeconds,
    requestId: parsed.requestId ?? requestId,
    fieldErrors: parsed.fieldErrors,
    details: parsed.details,
  });
}

function firstHeader(value: string | string[] | undefined): string | undefined {
  const text = Array.isArray(value) ? value[0] : value;
  return typeof text === "string" && text.trim() ? text.trim() : undefined;
}

function headerString(value: number | string | string[] | undefined): string | undefined {
  if (typeof value === "string") return value;
  if (typeof value === "number") return String(value);
  return undefined;
}

export function getRequestId(request: FastifyRequest): string {
  return requestIds.get(request) ?? firstHeader(request.headers["x-request-id"]) ?? randomUUID();
}

function identityFor(request: FastifyRequest): string {
  const user = request.user as { orgId?: unknown; userId?: unknown; accountId?: unknown } | undefined;
  if (user && typeof user === "object") {
    if (typeof user.orgId === "string" && user.orgId) return `org:${user.orgId}`;
    if (typeof user.userId === "string" && user.userId) return `user:${user.userId}`;
    if (typeof user.accountId === "string" && user.accountId) return `user:${user.accountId}`;
  }
  const pluginAuth = (request as FastifyRequest & { pluginAuth?: { orgId?: string } }).pluginAuth;
  if (pluginAuth?.orgId) return `org:${pluginAuth.orgId}`;
  const authorization = firstHeader(request.headers.authorization);
  if (authorization) {
    return `credential:${createHash("sha256").update(authorization).digest("hex").slice(0, 32)}`;
  }
  const headerOrg = firstHeader(request.headers["x-org-id"]);
  if (headerOrg) return `org:${headerOrg}`;
  const headerUser = firstHeader(request.headers["x-user-id"]);
  if (headerUser) return `user:${headerUser}`;
  return "anonymous";
}

function pathFor(request: FastifyRequest): string {
  const route = request.routeOptions?.url;
  if (route) return route;
  try {
    return new URL(request.raw.url ?? request.url, "http://api.internal").pathname;
  } catch {
    return request.url;
  }
}

function buildCacheKey(request: FastifyRequest, key: string): string {
  return `${request.method.toUpperCase()}:${pathFor(request)}:${identityFor(request)}:${key}`;
}

function maybePrune(now: number): void {
  if (now - lastPruneAt < 1_000 && responses.size < MAX_CACHE_ENTRIES) return;
  lastPruneAt = now;
  for (const [key, entry] of responses) {
    if (entry.expiresAt <= now) responses.delete(key);
  }
  while (responses.size >= MAX_CACHE_ENTRIES) {
    const oldest = responses.keys().next().value;
    if (!oldest) break;
    responses.delete(oldest);
  }
}

function lookupResponse(key: string, now: number): CachedResponse | undefined {
  maybePrune(now);
  const entry = responses.get(key);
  if (!entry) return undefined;
  if (entry.expiresAt <= now) {
    responses.delete(key);
    return undefined;
  }
  responses.delete(key);
  responses.set(key, entry);
  return entry;
}

function storeResponse(key: string, entry: CachedResponse): void {
  maybePrune(entry.expiresAt - IDEMPOTENCY_TTL_MS);
  responses.set(key, entry);
}

export function clearIdempotencyCache(): void {
  responses.clear();
}

async function requestIdHook(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const incoming = firstHeader(request.headers["x-request-id"]);
  const requestId = incoming && VALID_REQUEST_ID.test(incoming) ? incoming : randomUUID();
  requestIds.set(request, requestId);
  reply.header("X-Request-ID", requestId);
}

async function idempotencyReplayHook(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void | FastifyReply> {
  const key = firstHeader(request.headers["idempotency-key"] ?? request.headers["Idempotency-Key"]);
  if (!key || key.length > 256) {
    idempotencyKeys.set(request, null);
    return;
  }
  const cacheKey = buildCacheKey(request, key);
  idempotencyKeys.set(request, cacheKey);
  const entry = lookupResponse(cacheKey, Date.now());
  if (!entry) return;
  for (const name of REPLAY_HEADERS) {
    const value = entry.headers[name];
    if (value) reply.header(name, value);
  }
  reply.header("Idempotent-Replay", "true");
  request.log.info({ requestId: getRequestId(request), code: "IDEMPOTENT_REPLAY" }, "idempotent replay");
  return reply.code(entry.statusCode).send(entry.body);
}

function captureHeaders(reply: FastifyReply): Record<string, string> {
  const headers: Record<string, string> = {};
  for (const name of REPLAY_HEADERS) {
    const value = headerString(reply.getHeader(name));
    if (value) headers[name] = value;
  }
  return headers;
}

async function idempotencyStoreHook(
  request: FastifyRequest,
  reply: FastifyReply,
  payload: unknown,
): Promise<unknown> {
  const cacheKey = idempotencyKeys.get(request);
  if (!cacheKey || reply.statusCode < 200 || reply.statusCode >= 300) return payload;
  if (reply.getHeader("Idempotent-Replay") !== undefined) return payload;
  const contentType = headerString(reply.getHeader("content-type")) ?? "";
  if (contentType && !/^application\/(?:[\w.+-]+\+)?json\b/i.test(contentType)) return payload;
  const body = typeof payload === "string" ? payload : Buffer.isBuffer(payload) ? payload.toString("utf8") : null;
  if (body === null || Buffer.byteLength(body, "utf8") > MAX_CACHE_BODY_BYTES) return payload;
  storeResponse(cacheKey, {
    statusCode: reply.statusCode,
    headers: captureHeaders(reply),
    body,
    expiresAt: Date.now() + IDEMPOTENCY_TTL_MS,
  });
  return payload;
}

function validationFieldErrors(
  validation: ErrorWithExtras["validation"],
): Record<string, string[]> | undefined {
  if (!Array.isArray(validation) || !validation.length) return undefined;
  const fieldErrors: Record<string, string[]> = {};
  for (const item of validation) {
    const field = item?.instancePath?.replace(/^\//, "") || item?.params?.missingProperty || "request";
    const message = item?.message ?? RESILIENCE_MESSAGES.validation;
    const existing = fieldErrors[field] ?? [];
    existing.push(message);
    fieldErrors[field] = existing;
  }
  return Object.keys(fieldErrors).length ? fieldErrors : undefined;
}

export function resilienceErrorHandler(error: unknown, request: FastifyRequest, reply: FastifyReply): FastifyReply {
  const extras: ErrorWithExtras =
    error && typeof error === "object" ? (error as ErrorWithExtras) : {};
  const requestId = getRequestId(request);
  const status = normalizeStatus(extras.statusCode);
  const malformedJson =
    extras.code === "FST_ERR_CTP_INVALID_JSON_BODY" ||
    extras.code === "FST_ERR_CTP_EMPTY_JSON_BODY" ||
    (status === 400 && error instanceof SyntaxError);
  const parsed = parseApiErrorBody(status, extras);
  const retryAfterSeconds = parsed.retryAfterSeconds;
  const body = standardError({
    status,
    message: malformedJson
      ? "The request body is not valid JSON. Please check it and try again."
      : status >= 500
        ? RESILIENCE_MESSAGES.server
        : extras.message,
    code: malformedJson ? "BAD_REQUEST" : extras.code,
    retryable: extras.retryable ?? isRetryableStatus(status),
    retryAfterSeconds,
    requestId,
    fieldErrors: extras.fieldErrors ?? validationFieldErrors(extras.validation),
    details: extras.details,
  });
  request.log.error({ err: error, requestId, status }, "request failed");
  const delay = retryAfterMs({ retryAfterSeconds: body.retryAfterSeconds });
  if (delay !== null) reply.header("Retry-After", String(Math.ceil(delay / 1_000)));
  return reply.code(status).send(body);
}

export function resilienceNotFoundHandler(request: FastifyRequest, reply: FastifyReply): FastifyReply {
  return reply.code(404).send(
    standardError({
      status: 404,
      message: RESILIENCE_MESSAGES.notFound,
      requestId: getRequestId(request),
    }),
  );
}

export interface ResilienceHookOptions {
  requestId?: boolean;
}

export function registerRequestIdHook(app: FastifyInstance): void {
  app.addHook("onRequest", requestIdHook);
}

export function registerResilienceHooks(app: FastifyInstance, options: ResilienceHookOptions = {}): void {
  if (options.requestId !== false) registerRequestIdHook(app);
  app.addHook("onRequest", idempotencyReplayHook);
  app.addHook("onSend", idempotencyStoreHook);
  app.setErrorHandler(resilienceErrorHandler);
  app.setNotFoundHandler(resilienceNotFoundHandler);
}
