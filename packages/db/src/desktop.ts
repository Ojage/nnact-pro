// Desktop app sign-in (migration 0071, docs/adr/0065-desktop-app.md).
// The desktop app signs in through the browser: the signed-in person approves
// the app, the API stores a one-time code bound to the app's PKCE challenge and
// loopback address, and the app exchanges that code for its own credentials.
import { pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { users } from "./schema.js";
export type { DesktopAuthorization } from "./desktop.types.js";

export const desktopAuthorizations = pgTable("desktop_authorizations", {
  id: uuid("id").primaryKey().defaultRandom(),
  /** The membership that approved the app. */
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  /** SHA-256 of the one-time code; the code itself is never stored. */
  codeHash: text("code_hash").notNull().unique(),
  /** BASE64URL(SHA-256(code_verifier)) sent by the app (PKCE, S256 only). */
  codeChallenge: text("code_challenge").notNull(),
  /** The loopback address the browser hands the code back to. */
  redirectUri: text("redirect_uri").notNull(),
  deviceName: text("device_name").notNull(),
  platform: text("platform").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});
