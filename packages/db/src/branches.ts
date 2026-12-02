// Branches: organization > branch. Jobs carry the branch; job-linked records
// inherit it through their job. Every organization has exactly one default
// branch, created by migration 0060 for existing organizations and by a
// database trigger for new ones.
import { boolean, doublePrecision, index, jsonb, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { orgs, users } from "./schema.js";
export type { Branch, BranchMembership } from "./branches.types.js";

export const branches = pgTable(
  "branches",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => orgs.id, { onDelete: "cascade" }),
    /** Google-style project id for URLs and display, derived from the branch name. */
    publicId: text("public_id").default(sql`nnact_new_branch_public_id()`).notNull(),
    name: text("name").notNull(),
    isDefault: boolean("is_default").default(false).notNull(),
    /** Short code shown on documents and lists, unique per organization (migration 0069). */
    code: text("code"),
    address: text("address"),
    city: text("city"),
    latitude: doublePrecision("latitude"),
    longitude: doublePrecision("longitude"),
    phone: text("phone"),
    email: text("email"),
    /** 'active' or 'inactive'. Inactive branches keep their records but take no new work. */
    status: text("status").$type<"active" | "inactive">().default("active").notNull(),
    managerUserId: uuid("manager_user_id").references(() => users.id, { onDelete: "set null" }),
    /** Branch-level configuration (working hours, service areas) layered over the organization's. */
    settings: jsonb("settings").$type<Record<string, unknown>>().default(sql`'{}'::jsonb`).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    publicId: uniqueIndex("branches_public_id_idx").on(t.publicId),
    orgName: uniqueIndex("branches_org_name_idx").on(t.orgId, t.name),
    orgDefault: uniqueIndex("branches_org_default_idx").on(t.orgId).where(sql`${t.isDefault}`),
  }),
);

/** Branches a user with branch_access 'specific' may use. */
export const branchMemberships = pgTable(
  "branch_memberships",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    branchId: uuid("branch_id")
      .notNull()
      .references(() => branches.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.userId, t.branchId] }),
    branch: index("branch_memberships_branch_idx").on(t.branchId),
  }),
);

