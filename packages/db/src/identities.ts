// Personal identities (migration 0070, docs/adr/0064-identity-and-membership.md).
// One login per person, independent of any organization. A users row is a
// membership of an identity in one organization.
import { pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
export type { Identity } from "./identities.types.js";

export const identities = pgTable("identities", {
  id: uuid("id").primaryKey().defaultRandom(),
  /** Lower-case; unique when present. Phone-only people have none. */
  email: text("email"),
  /** Normalized international digits (2376XXXXXXXX); unique when present. */
  phone: text("phone"),
  name: text("name").notNull(),
  passwordHash: text("password_hash"),
  emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
  phoneVerifiedAt: timestamp("phone_verified_at", { withTimezone: true }),
  /** 'active' or 'suspended'. A suspended identity cannot sign in or use any membership. */
  status: text("status").$type<"active" | "suspended">().default("active").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});
