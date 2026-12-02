// The offline sync engine every client runs (technician app, browser,
// desktop shell). It owns no storage and no network code: a SyncStore (the
// device's transactional database) and a SyncTransport (HTTP) are injected,
// so the same rules run everywhere. Screens read and write the local store;
// the engine keeps it consistent with the server.
import { SYNC_POLICY, decideOutboxAction, decideTransportFailure } from "./sync.js";
import type { SyncOpV2DTO } from "./sync.types.js";
import type {
  SyncEngineOptions,
  SyncEngineState,
  SyncRunSummary,
  TransportFailure,
} from "./sync-engine.types.js";
export type {
  OutboxCounts,
  OutboxEntry,
  SyncEngineOptions,
  SyncEngineState,
  SyncPushContext,
  SyncRunSummary,
  SyncStore,
  SyncTransport,
  TransportFailure,
} from "./sync-engine.types.js";

export function isTransportFailure(error: unknown): error is TransportFailure {
  return Boolean(error && typeof error === "object" && typeof (error as { status?: unknown }).status === "number");
}

const MAX_PULL_PAGES = 200;

export class SyncEngine {
  private running: Promise<SyncRunSummary> | null = null;
  private readonly now: () => number;
  private readonly random: () => number;
  private readonly options: SyncEngineOptions;

  constructor(options: SyncEngineOptions) {
    this.options = options;
    this.now = options.now ?? Date.now;
    this.random = options.random ?? Math.random;
  }

  /** Saves a change locally first. It is never lost, whatever the network does. */
  async enqueue(op: SyncOpV2DTO): Promise<void> {
    await this.options.store.enqueue({ ...op, deviceId: op.deviceId ?? this.options.context.deviceId }, this.now());
  }

  /** Runs one push-then-pull cycle. Concurrent calls share the running cycle. */
  sync(): Promise<SyncRunSummary> {
    if (!this.running) {
      this.running = this.run().finally(() => {
        this.running = null;
      });
    }
    return this.running;
  }

  private async run(): Promise<SyncRunSummary> {
    let pushed = 0;
    let pulled = 0;
    let state: SyncEngineState = "idle";
    let authRequired = false;
    try {
      pushed = await this.pushAll();
      for (const bucket of this.options.buckets) pulled += await this.pullBucket(bucket);
    } catch (error) {
      if (isTransportFailure(error)) {
        if (error.status === 401 || error.status === 403) authRequired = true;
        state = error.status === 0 ? "offline" : "error";
      } else {
        state = "error";
      }
    }
    const counts = await this.options.store.counts();
    if (state === "idle" && (counts.conflict || counts.needsAttention || counts.deadLetter)) state = "attention";
    return { state, pushed, pulled, counts, authRequired, finishedAt: this.now() };
  }

  private async pushAll(): Promise<number> {
    const store = this.options.store;
    const batchSize = Math.min(this.options.batchSize ?? 100, SYNC_POLICY.maxBatchOps);
    let pushed = 0;
    for (let round = 0; round < 100; round++) {
      const due = await store.due(this.now(), batchSize);
      if (!due.length) return pushed;
      let results;
      try {
        results = await this.options.transport.push(due.map((entry) => entry.op), this.options.context);
      } catch (error) {
        const auth = isTransportFailure(error) && (error.status === 401 || error.status === 403);
        if (!auth) {
          // Offline, timeout or server trouble: back off every entry of the batch; keep them all.
          for (const entry of due) {
            await store.settle(entry.op.opId, decideTransportFailure(entry.attempts + 1, this.random), this.now());
          }
        }
        throw error;
      }
      const byOp = new Map(results.map((result) => [result.opId, result]));
      for (const entry of due) {
        const result = byOp.get(entry.op.opId);
        const action = result
          ? decideOutboxAction(result, entry.attempts + 1, this.random)
          : decideTransportFailure(entry.attempts + 1, this.random);
        await store.settle(entry.op.opId, action, this.now(), result?.version);
        if (action.action === "synced") pushed++;
      }
      if (due.length < batchSize) return pushed;
    }
    return pushed;
  }

  private async pullBucket(bucket: string): Promise<number> {
    const store = this.options.store;
    const pageSize = this.options.pageSize ?? SYNC_POLICY.pullPageDefault;
    let pulled = 0;
    let after = await store.cursor(bucket);
    for (let page = 0; page < MAX_PULL_PAGES; page++) {
      let response;
      try {
        response = await this.options.transport.pull(bucket, after, pageSize, this.options.context.deviceId);
      } catch (error) {
        if (isTransportFailure(error) && error.status === 410) {
          // The server pruned past our cursor: start a fresh snapshot of this bucket.
          await store.resetBucket(bucket);
          after = null;
          continue;
        }
        throw error;
      }
      if (response.environment !== this.options.context.environment) {
        throw { status: 409, code: "SYNC_ENVIRONMENT_MISMATCH", message: "the server answered for another environment" } satisfies TransportFailure;
      }
      await store.applyPage(bucket, response);
      pulled += response.changes.length;
      after = response.cursor;
      if (!response.hasMore) break;
    }
    return pulled;
  }
}
