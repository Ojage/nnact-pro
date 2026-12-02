-- Desktop app sign-in through the browser (docs/adr/0065-desktop-app.md).
--
-- A signed-in person approves the desktop app in their browser. The API keeps
-- a one-time code (hashed) bound to the app's PKCE challenge and its loopback
-- redirect address; the app exchanges it once, within five minutes, for its
-- own refresh token. Rows are short-lived and safe to prune after expiry.
CREATE TABLE IF NOT EXISTS "desktop_authorizations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE cascade,
	"code_hash" text NOT NULL,
	"code_challenge" text NOT NULL,
	"redirect_uri" text NOT NULL,
	"device_name" text NOT NULL,
	"platform" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "desktop_authorizations_code_hash_unique" UNIQUE("code_hash")
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "desktop_authorizations_expires_idx" ON "desktop_authorizations" ("expires_at");
