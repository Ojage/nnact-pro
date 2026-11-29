import AsyncStorage from "@react-native-async-storage/async-storage";
import { OFFLINE_QUEUE_POLICY } from "@nnact/shared";
import type { HttpMethod } from "./http";

const STORAGE_KEY = "nnact.customer.outbox.v1";
const CACHE_PREFIX = "nnact.customer.cache.";
const MANUAL_RETRY_MESSAGE = "Saved locally. Review this change and retry it manually.";

export interface QueuedWrite {
  opId: string;
  path: string;
  method: HttpMethod;
  body?: unknown;
  headers?: Record<string, string>;
  auth?: boolean;
  idempotencyKey?: string;
  baseUrl?: string;
  createdAt: number;
  attempts: number;
  lastError: string | null;
  replayable: boolean;
}

export type NewQueuedWrite = Omit<QueuedWrite, "createdAt" | "attempts" | "lastError" | "replayable"> & {
  replayable?: boolean;
};

export interface PendingSummary {
  total: number;
  replayable: number;
  manual: number;
}

export interface ReplayResult {
  succeeded: string[];
  failed: string[];
  skipped: string[];
}

export type OutboxSender = (operation: QueuedWrite) => Promise<unknown>;

let operations: QueuedWrite[] | null = null;
let loading: Promise<QueuedWrite[]> | null = null;
let replayInFlight: Promise<ReplayResult> | null = null;
const listeners = new Set<() => void>();

function notify(): void {
  for (const listener of listeners) listener();
}

export function subscribeOutbox(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function isQueuedWrite(value: unknown): value is QueuedWrite {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<QueuedWrite>;
  return (
    typeof candidate.opId === "string" &&
    typeof candidate.path === "string" &&
    typeof candidate.method === "string" &&
    typeof candidate.createdAt === "number" &&
    typeof candidate.attempts === "number" &&
    typeof candidate.replayable === "boolean"
  );
}

function pruneOperations(list: QueuedWrite[]): QueuedWrite[] {
  const cutoff = Date.now() - OFFLINE_QUEUE_POLICY.ttlMs;
  return list
    .filter((operation) => operation.createdAt > cutoff)
    .sort((a, b) => a.createdAt - b.createdAt)
    .slice(-OFFLINE_QUEUE_POLICY.maxOperations);
}

async function readOperations(): Promise<QueuedWrite[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return pruneOperations(parsed.filter(isQueuedWrite));
  } catch {
    return [];
  }
}

async function persist(): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(operations ?? []));
  } catch {
    return;
  }
}

export async function loadOutbox(): Promise<QueuedWrite[]> {
  if (operations) return operations;
  if (!loading) {
    loading = readOperations()
      .then((loaded) => {
        operations = loaded;
        return loaded;
      })
      .finally(() => {
        loading = null;
      });
  }
  return loading;
}

async function ensureLoaded(): Promise<QueuedWrite[]> {
  return operations ?? loadOutbox();
}

export function getPendingSummary(): PendingSummary {
  const list = operations ?? [];
  const replayable = list.filter((operation) => operation.replayable).length;
  return { total: list.length, replayable, manual: list.length - replayable };
}

export function getPendingCount(): number {
  return getPendingSummary().total;
}

export async function getPendingOperations(): Promise<QueuedWrite[]> {
  const list = await ensureLoaded();
  return list.map((operation) => ({ ...operation }));
}

export async function enqueueSafeWrite(input: NewQueuedWrite): Promise<QueuedWrite> {
  const list = await ensureLoaded();
  const existing = list.find((operation) => operation.opId === input.opId);
  if (existing) {
    notify();
    return { ...existing };
  }

  const replayable = input.replayable === true && Boolean(input.idempotencyKey);
  const operation: QueuedWrite = {
    ...input,
    replayable,
    createdAt: Date.now(),
    attempts: 0,
    lastError: replayable ? null : MANUAL_RETRY_MESSAGE,
  };
  operations = pruneOperations([...list, operation]);
  await persist();
  notify();
  return { ...operation };
}

function errorStatus(error: unknown): number | undefined {
  if (!error || typeof error !== "object" || !("status" in error)) return undefined;
  const status = (error as { status?: unknown }).status;
  return typeof status === "number" ? status : undefined;
}

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return "Sync failed. Review this change and try again.";
}

async function doReplay(send: OutboxSender, opIds?: readonly string[]): Promise<ReplayResult> {
  const list = await ensureLoaded();
  const result: ReplayResult = { succeeded: [], failed: [], skipped: [] };
  const seen = new Set<string>();
  let changed = false;

  for (const operation of [...list]) {
    if (opIds && !opIds.includes(operation.opId)) continue;
    if (seen.has(operation.opId)) {
      result.skipped.push(operation.opId);
      continue;
    }
    seen.add(operation.opId);

    if (!operation.replayable) {
      result.skipped.push(operation.opId);
      continue;
    }
    if (Date.now() - operation.createdAt > OFFLINE_QUEUE_POLICY.ttlMs) {
      operations = (operations ?? []).filter((item) => item.opId !== operation.opId);
      changed = true;
      result.skipped.push(operation.opId);
      continue;
    }

    try {
      await send(operation);
      operations = (operations ?? []).filter((item) => item.opId !== operation.opId);
      changed = true;
      result.succeeded.push(operation.opId);
    } catch (error) {
      operation.attempts += 1;
      operation.lastError = errorMessage(error);
      const status = errorStatus(error);
      if (typeof status === "number" && status >= 400 && status < 500) {
        operation.replayable = false;
        operation.lastError = MANUAL_RETRY_MESSAGE;
      }
      changed = true;
      result.failed.push(operation.opId);
    }
  }

  if (changed) {
    await persist();
    notify();
  }
  return result;
}

export function replayOutbox(send: OutboxSender, opIds?: readonly string[]): Promise<ReplayResult> {
  if (!opIds && replayInFlight) return replayInFlight;
  const task = doReplay(send, opIds).finally(() => {
    if (!opIds) replayInFlight = null;
  });
  if (!opIds) replayInFlight = task;
  return task;
}

export async function retryManualOperations(send: OutboxSender): Promise<ReplayResult> {
  const list = await ensureLoaded();
  const ids = list.filter((operation) => !operation.replayable && operation.idempotencyKey).map((operation) => operation.opId);
  if (ids.length === 0) return { succeeded: [], failed: [], skipped: [] };
  for (const operation of list) {
    if (!ids.includes(operation.opId)) continue;
    operation.replayable = true;
    operation.attempts = 0;
    operation.lastError = null;
  }
  await persist();
  notify();
  return replayOutbox(send, ids);
}

export async function removeOperation(opId: string): Promise<void> {
  const list = await ensureLoaded();
  operations = list.filter((operation) => operation.opId !== opId);
  await persist();
  notify();
}

export async function clearOutbox(): Promise<void> {
  await ensureLoaded();
  operations = [];
  await persist();
  notify();
}

export async function readCache<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(`${CACHE_PREFIX}${key}`);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function writeCache<T>(key: string, value: T): Promise<void> {
  try {
    await AsyncStorage.setItem(`${CACHE_PREFIX}${key}`, JSON.stringify(value));
  } catch {
    return;
  }
}

export async function clearCache(key: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(`${CACHE_PREFIX}${key}`);
  } catch {
    return;
  }
}
