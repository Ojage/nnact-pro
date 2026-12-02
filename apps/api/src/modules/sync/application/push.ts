// Sync protocol v2 push (docs/adr/0060-sync-protocol-v2.md).
//
// Wraps the v1 executor with the guarantees offline clients need:
//  - exactly-once: an accepted opId is recorded with its write, in one
//    transaction, so a resent op is answered `duplicate`;
//  - causal order: an op waits (`deferred`) until every op in its dependsOn
//    was accepted;
//  - no blind last-write-wins: a stale op is rebased only when the conflict
//    policy proves it safe, otherwise both versions are kept as a review item.
import { and, eq, inArray, sql } from "drizzle-orm";
import { syncConflicts, syncOperations } from "@nnact/db";
import type { Database } from "@nnact/db";
import { conflictingFields } from "@nnact/shared";
import type { SyncConflictReason, SyncPushResultV2DTO, SyncResultDTO } from "@nnact/shared";
import { decideRebase } from "../domain/conflict-policy.js";
import { applyOne } from "./executor.js";
import { loadRow } from "./rows.js";
import type { Tx } from "./executor.types.js";
import type { PushContext, PushOp } from "./push.types.js";
export type { PushContext, PushOp } from "./push.types.js";

class LedgerRace extends Error {}

function rejected(op: PushOp, message: string): SyncPushResultV2DTO {
  return { opId: op.opId, ok: false, status: "rejected", error: { kind: "validation", message } };
}

function deferred(op: PushOp, message: string): SyncPushResultV2DTO {
  return { opId: op.opId, ok: false, status: "deferred", error: { kind: "retryable", message } };
}

function isTransient(error: unknown): boolean {
  const message = error instanceof Error ? error.message : "";
  return /deadlock|lock|serialization|could not serialize|connection|closed|econnreset|timeout/i.test(message);
}

async function storedResult(database: Database | Tx, orgId: string, opId: string) {
  const [row] = await database
    .select({ tableName: syncOperations.tableName, entityId: syncOperations.entityId, result: syncOperations.result })
    .from(syncOperations)
    .where(and(eq(syncOperations.orgId, orgId), eq(syncOperations.opId, opId)))
    .limit(1);
  return row ?? null;
}

function duplicateOf(op: PushOp, prior: { tableName: string; entityId: string; result: Record<string, unknown> }): SyncPushResultV2DTO {
  if (prior.tableName !== op.table || prior.entityId !== op.entityId) {
    return rejected(op, "this opId was already used for a different record");
  }
  const version = typeof prior.result.version === "number" ? prior.result.version : undefined;
  return { opId: op.opId, ok: true, status: "duplicate", ...(version !== undefined ? { version } : {}) };
}

async function accept(tx: Tx, ctx: PushContext, op: PushOp, status: "accepted" | "duplicate"): Promise<SyncPushResultV2DTO> {
  const row = op.type === "delete" ? null : await loadRow(tx, op.table, op.entityId, ctx.orgId);
  const version = typeof row?.version === "number" ? row.version : undefined;
  const result = { status: "accepted", ...(version !== undefined ? { version } : {}) };
  const inserted = await tx
    .insert(syncOperations)
    .values({
      orgId: ctx.orgId,
      opId: op.opId,
      deviceId: op.deviceId ?? ctx.deviceId,
      actorId: /^[0-9a-f-]{36}$/i.test(ctx.actor.userId) ? ctx.actor.userId : null,
      branchId: ctx.actor.branchId ?? null,
      tableName: op.table,
      entityId: op.entityId,
      opType: op.type,
      status: "accepted",
      result,
    })
    .onConflictDoNothing()
    .returning({ opId: syncOperations.opId });
  if (inserted.length === 0) throw new LedgerRace("op recorded concurrently");
  return { opId: op.opId, ok: true, status, ...(version !== undefined ? { version } : {}) };
}

async function recordConflict(
  tx: Tx,
  ctx: PushContext,
  op: PushOp,
  reason: SyncConflictReason,
  current: Record<string, unknown> | null,
): Promise<SyncPushResultV2DTO> {
  const fields = conflictingFields(op.payload, current);
  const currentVersion = typeof current?.version === "number" ? current.version : null;
  const actorId = /^[0-9a-f-]{36}$/i.test(ctx.actor.userId) ? ctx.actor.userId : null;
  const [created] = await tx
    .insert(syncConflicts)
    .values({
      orgId: ctx.orgId,
      branchId: ctx.actor.branchId ?? null,
      opId: op.opId,
      deviceId: op.deviceId ?? ctx.deviceId,
      actorId,
      tableName: op.table,
      entityId: op.entityId,
      opType: op.type,
      reason,
      baseVersion: op.baseVersion ?? null,
      currentVersion,
      clientPayload: op.payload,
      serverRow: current,
      conflictingFields: fields,
    })
    .onConflictDoNothing()
    .returning({ id: syncConflicts.id });
  const conflictId =
    created?.id ??
    (
      await tx
        .select({ id: syncConflicts.id })
        .from(syncConflicts)
        .where(and(eq(syncConflicts.orgId, ctx.orgId), eq(syncConflicts.opId, op.opId)))
        .limit(1)
    )[0]?.id;
  return {
    opId: op.opId,
    ok: false,
    status: "conflict",
    conflict: { currentVersion: currentVersion ?? 0, conflictId, reason, conflictingFields: fields },
  };
}

function fromExecutor(op: PushOp, result: SyncResultDTO): SyncPushResultV2DTO {
  const kind = result.error?.kind ?? "unknown";
  const message = result.error?.message ?? "the server did not accept this change";
  if (kind === "validation" || kind === "fatal") return rejected(op, message);
  return deferred(op, message);
}

async function pushOne(database: Database, ctx: PushContext, op: PushOp): Promise<SyncPushResultV2DTO> {
  const prior = await storedResult(database, ctx.orgId, op.opId);
  if (prior) return duplicateOf(op, prior);

  const [open] = await database
    .select()
    .from(syncConflicts)
    .where(and(eq(syncConflicts.orgId, ctx.orgId), eq(syncConflicts.opId, op.opId)))
    .limit(1);
  if (open) {
    return {
      opId: op.opId,
      ok: false,
      status: "conflict",
      conflict: {
        currentVersion: open.currentVersion ?? 0,
        conflictId: open.id,
        reason: open.reason,
        conflictingFields: open.conflictingFields,
      },
    };
  }

  const dependsOn = Array.from(new Set(op.dependsOn ?? [])).filter((id) => id !== op.opId);
  if (dependsOn.length) {
    const accepted = await database
      .select({ opId: syncOperations.opId })
      .from(syncOperations)
      .where(and(eq(syncOperations.orgId, ctx.orgId), inArray(syncOperations.opId, dependsOn)));
    const waiting = dependsOn.length - accepted.length;
    if (waiting > 0) return deferred(op, `waiting for ${waiting} earlier change(s) to be accepted`);
  }

  try {
    return await database.transaction(async (tx) => {
      // Serialize ops on the same record so a version check and its write see the same row.
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${ctx.orgId} || ':sync:' || ${op.entityId}))`);
      const again = await storedResult(tx, ctx.orgId, op.opId);
      if (again) return duplicateOf(op, again);

      const current = await loadRow(tx, op.table, op.entityId, ctx.orgId);
      if (op.type === "create" && current) {
        // The client-generated id already exists here: the create reached us before.
        return accept(tx, ctx, op, "duplicate");
      }

      let effective: PushOp = op;
      if (op.type !== "create" && current && typeof op.baseVersion === "number" && current.version !== op.baseVersion) {
        const decision = decideRebase({
          table: op.table,
          opType: op.type,
          payload: op.payload,
          baseValues: op.baseValues,
          current,
        });
        if (!decision.rebase) return recordConflict(tx, ctx, op, "stale_version", current);
        effective = { ...op, baseVersion: Number(current.version) };
      }

      const result = await applyOne(tx, ctx.orgId, effective, ctx.actor);
      if (result.ok) return accept(tx, ctx, op, "accepted");
      if (result.conflict) return recordConflict(tx, ctx, op, "stale_version", await loadRow(tx, op.table, op.entityId, ctx.orgId));
      const message = result.error?.message ?? "";
      if (ctx.actor.role === "technician" && /not assigned to this technician/.test(message) && current) {
        return recordConflict(tx, ctx, op, "reassigned", current);
      }
      if (effective !== op && /transition/.test(message)) {
        return recordConflict(tx, ctx, op, "invalid_transition", current);
      }
      return fromExecutor(op, result);
    });
  } catch (error) {
    if (error instanceof LedgerRace) {
      const raced = await storedResult(database, ctx.orgId, op.opId);
      if (raced) return duplicateOf(op, raced);
    }
    if (isTransient(error)) return deferred(op, "temporary server problem; will retry");
    const message = error instanceof Error ? error.message : "unknown error";
    if (/reference validation failed/.test(message)) return rejected(op, message);
    return deferred(op, message);
  }
}

/** Applies v2 ops in order, each in its own transaction. */
export async function pushOps(database: Database, ctx: PushContext, ops: PushOp[]): Promise<SyncPushResultV2DTO[]> {
  const results: SyncPushResultV2DTO[] = [];
  for (const op of ops) {
    const result = await pushOne(database, ctx, op);
    results.push({ ...result, scope: ctx.scope });
  }
  return results;
}
