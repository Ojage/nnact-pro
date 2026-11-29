// Environments (migration 0067, docs/adr/0061-environments-as-linked-organizations.md).
// The owner's sandbox switch lives on the production org; the sandbox itself
// is a linked organization (orgs.environment = 'sandbox').
import { boolean, integer, pgTable, timestamp, uuid } from "drizzle-orm/pg-core";
import { orgs, users } from "./schema.js";
export type { SandboxSettings } from "./environments.types.js";

export const sandboxSettings = pgTable("sandbox_settings", {
  orgId: uuid("org_id").primaryKey().references(() => orgs.id, { onDelete: "cascade" }),
  enabled: boolean("enabled").default(false).notNull(),
  sandboxOrgId: uuid("sandbox_org_id").references(() => orgs.id, { onDelete: "set null" }),
  resetCount: integer("reset_count").default(0).notNull(),
  lastResetAt: timestamp("last_reset_at", { withTimezone: true }),
  updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});
