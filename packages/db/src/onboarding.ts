// Self-service onboarding (migration 0068, docs/adr/0062-onboarding-and-invitations.md):
// resumable registrations, setup progress and staff invitations.
import { sql } from "drizzle-orm";
import { index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { orgs, userRole, users } from "./schema.js";
import { identities } from "./identities.js";
export type { BusinessRegistration, OrganizationOnboarding, StaffInvitation } from "./onboarding.types.js";

export const businessRegistrations = pgTable(
  "business_registrations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    keyHash: text("key_hash").notNull(),
    businessName: text("business_name").notNull(),
    ownerName: text("owner_name").notNull(),
    /** Null when a signed-in person adds a company under their existing identity. */
    phone: text("phone"),
    email: text("email"),
    passwordHash: text("password_hash"),
    identityId: uuid("identity_id").references(() => identities.id, { onDelete: "set null" }),
    businessInfo: jsonb("business_info").$type<Record<string, unknown>>().default(sql`'{}'::jsonb`).notNull(),
    locale: text("locale").$type<"en" | "fr">().default("fr").notNull(),
    verificationChannel: text("verification_channel").$type<"phone" | "email" | "none">().notNull(),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    status: text("status").$type<"pending_verification" | "completed">().default("pending_verification").notNull(),
    orgId: uuid("org_id").references(() => orgs.id, { onDelete: "set null" }),
    ownerUserId: uuid("owner_user_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (t) => ({
    key: uniqueIndex("business_registrations_key_idx").on(t.keyHash),
  }),
);

export const organizationOnboarding = pgTable("organization_onboarding", {
  orgId: uuid("org_id").primaryKey().references(() => orgs.id, { onDelete: "cascade" }),
  status: text("status").$type<"in_progress" | "postponed" | "completed">().default("in_progress").notNull(),
  steps: jsonb("steps").$type<Record<string, { status: "done" | "skipped"; at: string }>>().default(sql`'{}'::jsonb`).notNull(),
  updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
});

export const staffInvitations = pgTable(
  "staff_invitations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id").notNull().references(() => orgs.id, { onDelete: "cascade" }),
    name: text("name"),
    role: userRole("role").notNull(),
    channel: text("channel").$type<"email" | "phone">().notNull(),
    email: text("email"),
    phone: text("phone"),
    branchAccess: text("branch_access").$type<"all" | "specific">().default("all").notNull(),
    branchIds: uuid("branch_ids").array().default(sql`'{}'::uuid[]`).notNull(),
    tokenHash: text("token_hash").notNull(),
    status: text("status").$type<"pending" | "accepted" | "revoked">().default("pending").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    invitedBy: uuid("invited_by").references(() => users.id, { onDelete: "set null" }),
    acceptedUserId: uuid("accepted_user_id").references(() => users.id, { onDelete: "set null" }),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    revokedBy: uuid("revoked_by").references(() => users.id, { onDelete: "set null" }),
    sendCount: integer("send_count").default(1).notNull(),
    lastSentAt: timestamp("last_sent_at", { withTimezone: true }).defaultNow().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    token: uniqueIndex("staff_invitations_token_idx").on(t.tokenHash),
    org: index("staff_invitations_org_idx").on(t.orgId, t.status, t.createdAt),
  }),
);
