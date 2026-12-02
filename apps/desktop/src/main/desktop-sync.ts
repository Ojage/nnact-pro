import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { SqlSyncStore, SyncEngine, migrateSqlSyncStore } from "@nnact/shared";
import type { SyncOpV2DTO, SyncPullResponseDTO, SyncPushResultV2DTO, SyncRunSummary, SyncTransport, TransportFailure } from "@nnact/shared";
import type { ApiClient } from "./api-client.js";
import type { ApiFailure } from "./api-client.types.js";
import type { BranchChoice } from "./config.types.js";
import type { StoredSession } from "./session-store.types.js";
import type { SyncProgress } from "./desktop-sync.types.js";
import { openSqlClient } from "./sqlite-client.js";

function toTransportFailure(error: unknown): TransportFailure {
  const failure = error as Partial<ApiFailure>;
  return { status: failure.status ?? 0, code: failure.code, message: failure.message ?? "offline" };
}

/**
 * This computer's local copy of its branch, kept in step by the shared sync
 * engine (the same one the technician app uses). One database per
 * organization and environment, so sandbox work can never reach production.
 */
export class DesktopSync {
  readonly store: SqlSyncStore;
  private readonly engine: SyncEngine;
  private readonly close: () => void;

  private constructor(store: SqlSyncStore, engine: SyncEngine, close: () => void) {
    this.store = store;
    this.engine = engine;
    this.close = close;
  }

  static async open(options: {
    userData: string;
    api: ApiClient;
    session: StoredSession;
    branch: BranchChoice;
    deviceId: string;
  }): Promise<DesktopSync> {
    const folder = join(options.userData, "data");
    mkdirSync(folder, { recursive: true });
    const file = join(folder, `${options.session.orgId}-${options.session.environment}.sqlite`);
    const { client, close } = openSqlClient(file);
    await migrateSqlSyncStore(client);
    const store = new SqlSyncStore(client);
    const transport: SyncTransport = {
      async push(ops: SyncOpV2DTO[], context) {
        try {
          const body = await options.api.json<{ results: SyncPushResultV2DTO[] }>("/api/sync", {
            method: "POST",
            body: JSON.stringify({ protocolVersion: 2, context, ops }),
          });
          return body.results;
        } catch (error) {
          throw toTransportFailure(error);
        }
      },
      async pull(bucket, after, limit, deviceId) {
        const query = new URLSearchParams({ bucket, limit: String(limit), deviceId, ...(after ? { after } : {}) });
        try {
          return await options.api.json<SyncPullResponseDTO>(`/api/sync/pull?${query}`);
        } catch (error) {
          throw toTransportFailure(error);
        }
      },
    };
    const buckets = options.session.role === "technician" ? [`tech:${options.session.userId}`] : [`branch:${options.branch.branchPublicId}`];
    const engine = new SyncEngine({
      store,
      transport,
      context: { deviceId: options.deviceId, environment: options.session.environment, branchPublicId: options.branch.branchPublicId },
      buckets,
    });
    return new DesktopSync(store, engine, close);
  }

  /**
   * Runs sync cycles until a cycle brings nothing new (a first download may
   * span many pages), reporting progress after each one.
   */
  async syncUntilCurrent(onProgress: (progress: SyncProgress) => void, maxRounds = 50): Promise<SyncRunSummary | null> {
    let pulled = 0;
    let last: SyncRunSummary | null = null;
    onProgress({ phase: "starting", pulled: 0, pending: 0 });
    for (let round = 0; round < maxRounds; round += 1) {
      last = await this.engine.sync();
      pulled += last.pulled;
      if (last.state === "offline") {
        onProgress({ phase: "offline", pulled, pending: last.counts.pending, summary: last });
        return last;
      }
      if (last.state === "error") {
        onProgress({ phase: "error", pulled, pending: last.counts.pending, summary: last, message: "Sync stopped with an error. It will retry." });
        return last;
      }
      onProgress({ phase: last.pushed > 0 ? "uploading" : "downloading", pulled, pending: last.counts.pending, summary: last });
      if (last.pulled === 0 && last.pushed === 0) break;
    }
    onProgress({ phase: "done", pulled, pending: last?.counts.pending ?? 0, summary: last ?? undefined });
    return last;
  }

  /** One background cycle; never throws, because offline is a normal state. */
  async syncOnce(): Promise<SyncRunSummary | null> {
    try {
      return await this.engine.sync();
    } catch {
      return null;
    }
  }

  dispose(): void {
    this.close();
  }
}
