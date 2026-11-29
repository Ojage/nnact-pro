// Audit trail for sensitive actions (migration 0066). Append-only by
// convention: the application never updates or deletes these rows.
import { sql } from "drizzle-orm";
import { index, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { orgs, users } from "./schema.js";
export type { AuditEvent } from "./audit.types.js";

export const auditEvents = pgTable(
  "audit_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id").notNull().references(() => orgs.id, { onDelete: "cascade" }),
    actorUserId: uuid("actor_user_id").references(() => users.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    targetType: text("target_type").notNull(),
    targetId: text("target_id"),
    details: jsonb("details").$type<Record<string, unknown>>().default(sql`'{}'::jsonb`).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    orgCreated: index("audit_events_org_created_idx").on(t.orgId, t.createdAt),
    target: index("audit_events_target_idx").on(t.orgId, t.targetType, t.targetId),
  }),
);
