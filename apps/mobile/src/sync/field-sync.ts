// Sync protocol v2 on the technician app: the shared SyncEngine over a
// durable expo-sqlite store. One local database per organization and
// environment, so sandbox work can never be pushed into production and a
// person in two organizations never mixes their data.
import * as SQLite from "expo-sqlite";
import * as SecureStore from "expo-secure-store";
import { SqlSyncStore, SyncEngine, migrateSqlSyncStore } from "@nnact/shared";
import type { SyncOpV2DTO, SyncPullResponseDTO, SyncPushResultV2DTO, SyncRunSummary, SyncTransport, TransportFailure } from "@nnact/shared";
import { getApiUrl } from "../env";
import type { FieldSyncHandle, FieldSyncSession } from "./field-sync.types";
export type { FieldSyncHandle, FieldSyncSession } from "./field-sync.types";

const DEVICE_KEY = "nnact.device-id";
const TIMEOUT_MS = 12_000;
let current: FieldSyncHandle | null = null;

function randomId(): string {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** A stable id for this installation, sent only to the tenant's own server. */
export async function deviceId(): Promise<string> {
  const saved = await SecureStore.getItemAsync(DEVICE_KEY);
  if (saved) return saved;
  const id = `mobile-${randomId()}`;
  await SecureStore.setItemAsync(DEVICE_KEY, id);
  return id;
}

/** Local database name for one organization and environment. */
export function fieldDatabaseName(orgId: string, environment: "production" | "sandbox"): string {
  return `nnactpro-sync-${orgId.replace(/[^a-z0-9-]/gi, "")}-${environment}.db`;
}

async function call<T>(session: FieldSyncSession, path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${getApiUrl()}${path}`, {
      ...init,
      headers: { "Content-Type": "application/json", authorization: `Bearer ${session.accessToken}` },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    throw { status: 0, message: error instanceof Error ? error.message : "offline" } satisfies TransportFailure;
  }
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { code?: string; error?: string };
    throw { status: response.status, code: body.code, message: body.error ?? `HTTP ${response.status}` } satisfies TransportFailure;
  }
  return (await response.json()) as T;
}

function transportFor(session: FieldSyncSession): SyncTransport {
  return {
    async push(ops: SyncOpV2DTO[], context) {
      const body = await call<{ results: SyncPushResultV2DTO[] }>(session, "/api/sync", {
        method: "POST",
        body: JSON.stringify({ protocolVersion: 2, context: { deviceId: context.deviceId, environment: context.environment, ...(context.branchPublicId ? { branchPublicId: context.branchPublicId } : {}) }, ops }),
      });
      return body.results;
    },
    async pull(bucket, after, limit, device) {
      const query = new URLSearchParams({ bucket, limit: String(limit), deviceId: device, ...(after ? { after } : {}) });
      return call<SyncPullResponseDTO>(session, `/api/sync/pull?${query}`);
    },
  };
}

/** The engine for this session, reopened when the organization or environment changes. */
export async function fieldSync(session: FieldSyncSession): Promise<FieldSyncHandle> {
  const key = `${session.orgId}:${session.environment}:${session.userId}`;
  if (current?.key === key) return current;
  const database = await SQLite.openDatabaseAsync(fieldDatabaseName(session.orgId, session.environment));
  await database.execAsync("PRAGMA journal_mode = WAL;");
  await migrateSqlSyncStore(database);
  const store = new SqlSyncStore(database);
  const engine = new SyncEngine({
    store,
    transport: transportFor(session),
    context: { deviceId: await deviceId(), environment: session.environment, ...(session.branchPublicId ? { branchPublicId: session.branchPublicId } : {}) },
    buckets: session.role === "technician" ? [`tech:${session.userId}`] : session.branchPublicId ? [`branch:${session.branchPublicId}`] : [],
  });
  current = { engine, store, key };
  return current;
}

/** One sync cycle plus the health beacon. Never throws: offline is a normal state. */
export async function runFieldSync(session: FieldSyncSession): Promise<SyncRunSummary | null> {
  try {
    const handle = await fieldSync(session);
    const summary = await handle.engine.sync();
    if (summary.state !== "offline") {
      await call(session, "/api/sync/devices/health", {
        method: "POST",
        body: JSON.stringify({
          deviceId: await deviceId(),
          platform: "mobile",
          pendingOps: summary.counts.pending,
          oldestPendingAt: summary.counts.oldestPendingAt ? new Date(summary.counts.oldestPendingAt).toISOString() : null,
          deadLetterOps: summary.counts.deadLetter,
          conflictOps: summary.counts.conflict,
        }),
      }).catch(() => undefined);
    }
    return summary;
  } catch {
    return null;
  }
}

/**
 * Sign-out cleanup. Synced data is wiped; work that has not reached the
 * server is kept unless the person explicitly discards it.
 */
export async function clearFieldSync(options: { discardUnsynced?: boolean } = {}): Promise<{ unsynced: number }> {
  if (!current) return { unsynced: 0 };
  const counts = await current.store.counts();
  const unsynced = counts.pending + counts.conflict + counts.needsAttention + counts.deadLetter;
  if (unsynced === 0 || options.discardUnsynced) await current.store.wipe();
  current = null;
  return { unsynced };
}
