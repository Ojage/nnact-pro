// Sync conflict review: a person sees both versions and decides. The decision
// is applied with the resolver's own permissions, recorded in the idempotency
// ledger (so the device's resend is answered `duplicate`) and audited.
import { and, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { syncConflicts, syncOperations } from "@nnact/db";
import type { Database, SyncConflict } from "@nnact/db";
import type { SyncConflictReviewDTO, SyncOpTable } from "@nnact/shared";
import { recordAudit } from "../../../platform/audit/audit-log.js";
import { applyOne } from "./executor.js";
import { loadRow } from "./rows.js";
import type { ListConflictsInput, ResolveConflictInput, ResolveConflictResult } from "./conflicts.types.js";
export type { ListConflictsInput, ResolveConflictInput, ResolveConflictResult } from "./conflicts.types.js";

function toDto(row: SyncConflict): SyncConflictReviewDTO {
  return {
    id: row.id,
    opId: row.opId,
    table: row.tableName,
    entityId: row.entityId,
    opType: row.opType,
    reason: row.reason,
    baseVersion: row.baseVersion,
    currentVersion: row.currentVersion,
    clientPayload: row.clientPayload,
    serverRow: row.serverRow ?? null,
    conflictingFields: row.conflictingFields,
    status: row.status,
    resolution: row.resolution ?? null,
    actorId: row.actorId,
    deviceId: row.deviceId,
    branchId: row.branchId,
    createdAt: row.createdAt.toISOString(),
    resolvedAt: row.resolvedAt ? row.resolvedAt.toISOString() : null,
    resolvedBy: row.resolvedBy,
  };
}

function branchFilter(branchIds: string[] | null) {
  if (branchIds === null) return undefined;
  if (!branchIds.length) return sql`false`;
  return or(inArray(syncConflicts.branchId, branchIds), isNull(syncConflicts.branchId));
}

export async function listConflicts(database: Database, input: ListConflictsInput): Promise<SyncConflictReviewDTO[]> {
  const conditions = [eq(syncConflicts.orgId, input.orgId)];
  if (input.status !== "all") conditions.push(eq(syncConflicts.status, input.status));
  const scoped = branchFilter(input.branchIds);
  if (scoped) conditions.push(scoped);
  const rows = await database
    .select()
    .from(syncConflicts)
    .where(and(...conditions))
    .orderBy(desc(syncConflicts.createdAt))
    .limit(input.limit);
  return rows.map(toDto);
}

export async function resolveConflict(database: Database, input: ResolveConflictInput): Promise<ResolveConflictResult> {
  return database.transaction(async (tx) => {
    const conditions = [eq(syncConflicts.orgId, input.orgId), eq(syncConflicts.id, input.conflictId)];
    const scoped = branchFilter(input.branchIds);
    if (scoped) conditions.push(scoped);
    const [conflict] = await tx.select().from(syncConflicts).where(and(...conditions)).for("update").limit(1);
    if (!conflict) return { ok: false, code: 404, error: "conflict not found" };
    if (conflict.status !== "open") return { ok: false, code: 409, error: "this conflict was already resolved" };

    const table = conflict.tableName as SyncOpTable;
    let version: number | null = null;
    if (input.decision === "apply_client") {
      const payload =
        input.fields && input.fields.length
          ? Object.fromEntries(Object.entries(conflict.clientPayload).filter(([key]) => input.fields!.includes(key)))
          : conflict.clientPayload;
      if (!Object.keys(payload).length && conflict.opType !== "delete") {
        return { ok: false, code: 422, error: "choose at least one field to apply" };
      }
      const current = await loadRow(tx, table, conflict.entityId, input.orgId);
      if (!current) return { ok: false, code: 422, error: "the record no longer exists" };
      const applied = await applyOne(
        tx,
        input.orgId,
        {
          opId: `${conflict.opId}:resolution`,
          type: conflict.opType === "delete" ? "delete" : "update",
          table,
          entityId: conflict.entityId,
          baseVersion: Number(current.version),
          payload,
        },
        { ...input.resolver, branchId: conflict.branchId ?? input.resolver.branchId },
      );
      if (!applied.ok) {
        return { ok: false, code: 422, error: applied.error?.message ?? "the change could not be applied" };
      }
      const after = conflict.opType === "delete" ? null : await loadRow(tx, table, conflict.entityId, input.orgId);
      version = typeof after?.version === "number" ? after.version : null;
    }

    const resolverId = /^[0-9a-f-]{36}$/i.test(input.resolver.userId) ? input.resolver.userId : null;
    await tx
      .insert(syncOperations)
      .values({
        orgId: input.orgId,
        opId: conflict.opId,
        deviceId: conflict.deviceId,
        actorId: conflict.actorId,
        branchId: conflict.branchId,
        tableName: conflict.tableName,
        entityId: conflict.entityId,
        opType: conflict.opType,
        status: input.decision === "apply_client" ? "accepted" : "superseded",
        result: { status: input.decision === "apply_client" ? "accepted" : "superseded", resolution: input.decision, ...(version !== null ? { version } : {}) },
      })
      .onConflictDoNothing();
    await tx
      .update(syncConflicts)
      .set({
        status: "resolved",
        resolution: input.decision,
        resolutionNote: input.note ?? null,
        resolvedBy: resolverId,
        resolvedAt: new Date(),
      })
      .where(eq(syncConflicts.id, conflict.id));
    await recordAudit(
      {
        orgId: input.orgId,
        actorUserId: resolverId,
        action: "sync.conflict.resolved",
        targetType: conflict.tableName,
        targetId: conflict.entityId,
        details: { conflictId: conflict.id, opId: conflict.opId, decision: input.decision, fields: input.fields ?? null },
      },
      tx,
    );
    return { ok: true, version };
  });
}
