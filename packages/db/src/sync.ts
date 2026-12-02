// Sync protocol v2 (docs/adr/0060-sync-protocol-v2.md): the idempotency
// ledger, conflict review items, the trigger-fed change feed behind bucket
// pulls, and per-device checkpoints. Migration 0065.
import { sql } from "drizzle-orm";
import { bigint, bigserial, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { orgs, users } from "./schema.js";
import { branches } from "./branches.js";
export type { SyncChange, SyncConflict, SyncDevice, SyncOperation } from "./sync.types.js";

export const syncOperations = pgTable(
  "sync_operations",
  {
    orgId: uuid("org_id").notNull().references(() => orgs.id, { onDelete: "cascade" }),
    opId: text("op_id").notNull(),
    deviceId: text("device_id"),
    actorId: uuid("actor_id"),
    branchId: uuid("branch_id"),
    tableName: text("table_name").notNull(),
    entityId: uuid("entity_id").notNull(),
    opType: text("op_type").notNull(),
    status: text("status").notNull(),
    result: jsonb("result").$type<Record<string, unknown>>().notNull(),
    receivedAt: timestamp("received_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.orgId, t.opId] }),
    received: index("sync_operations_received_idx").on(t.orgId, t.receivedAt),
  }),
);

export const syncConflicts = pgTable(
  "sync_conflicts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id").notNull().references(() => orgs.id, { onDelete: "cascade" }),
    branchId: uuid("branch_id").references(() => branches.id, { onDelete: "set null" }),
    opId: text("op_id").notNull(),
    deviceId: text("device_id"),
    actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
    tableName: text("table_name").notNull(),
    entityId: uuid("entity_id").notNull(),
    opType: text("op_type").notNull(),
    reason: text("reason").$type<"stale_version" | "invalid_transition" | "reassigned">().notNull(),
    baseVersion: integer("base_version"),
    currentVersion: integer("current_version"),
    clientPayload: jsonb("client_payload").$type<Record<string, unknown>>().notNull(),
    serverRow: jsonb("server_row").$type<Record<string, unknown> | null>(),
    conflictingFields: jsonb("conflicting_fields").$type<string[]>().default(sql`'[]'::jsonb`).notNull(),
    status: text("status").$type<"open" | "resolved" | "dismissed">().default("open").notNull(),
    resolution: text("resolution").$type<"keep_server" | "apply_client">(),
    resolutionNote: text("resolution_note"),
    resolvedBy: uuid("resolved_by").references(() => users.id, { onDelete: "set null" }),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    orgOp: uniqueIndex("sync_conflicts_org_op_idx").on(t.orgId, t.opId),
    open: index("sync_conflicts_open_idx").on(t.orgId, t.status, t.createdAt),
  }),
);

export const syncChanges = pgTable(
  "sync_changes",
  {
    seq: bigserial("seq", { mode: "number" }).primaryKey(),
    /** Writing transaction id; pulls only read rows from transactions older than every running one. */
    txId: bigint("tx_id", { mode: "number" }).default(sql`(pg_current_xact_id()::text)::bigint`).notNull(),
    orgId: uuid("org_id").notNull(),
    branchId: uuid("branch_id"),
    tableName: text("table_name").notNull(),
    entityId: uuid("entity_id").notNull(),
    op: text("op").$type<"upsert" | "delete">().notNull(),
    version: integer("version"),
    /** For jobs: the previous and current assignee, so a reassignment reaches both technicians. */
    assignees: uuid("assignees").array().default(sql`'{}'::uuid[]`).notNull(),
    changedAt: timestamp("changed_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    orgTx: index("sync_changes_org_tx_idx").on(t.orgId, t.txId, t.seq),
    changed: index("sync_changes_changed_idx").on(t.changedAt),
  }),
);

export const syncRetention = pgTable("sync_retention", {
  id: integer("id").primaryKey().default(1),
  prunedBeforeTx: bigint("pruned_before_tx", { mode: "number" }).default(0).notNull(),
  prunedAt: timestamp("pruned_at", { withTimezone: true }).defaultNow().notNull(),
});

export const syncDevices = pgTable(
  "sync_devices",
  {
    orgId: uuid("org_id").notNull().references(() => orgs.id, { onDelete: "cascade" }),
    deviceId: text("device_id").notNull(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    platform: text("platform"),
    appVersion: text("app_version"),
    cursors: jsonb("cursors").$type<Record<string, string>>().default(sql`'{}'::jsonb`).notNull(),
    pendingOps: integer("pending_ops").default(0).notNull(),
    oldestPendingAt: timestamp("oldest_pending_at", { withTimezone: true }),
    deadLetterOps: integer("dead_letter_ops").default(0).notNull(),
    conflictOps: integer("conflict_ops").default(0).notNull(),
    lastPushAt: timestamp("last_push_at", { withTimezone: true }),
    lastPullAt: timestamp("last_pull_at", { withTimezone: true }),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).defaultNow().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({ pk: primaryKey({ columns: [t.orgId, t.deviceId] }) }),
);
