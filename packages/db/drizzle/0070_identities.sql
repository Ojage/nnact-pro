-- Personal identities and organization memberships
-- (docs/adr/0064-identity-and-membership.md).
--
-- An identity is one person's login: phone and/or email, password and
-- verification state, independent of any organization. A users row is now a
-- membership: that identity in one organization, with its role, branch
-- access, title, active state and environment access. Membership rows keep
-- their ids, so every foreign key to users (jobs.assigned_to, audit, agent
-- runs, ...) stays valid. users.email/phone/name/password_hash remain as
-- copies for existing readers; the identity is the source of truth for
-- credentials.
CREATE TABLE IF NOT EXISTS "identities" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text,
	"phone" text,
	"name" text NOT NULL,
	"password_hash" text,
	"email_verified_at" timestamp with time zone,
	"phone_verified_at" timestamp with time zone,
	"status" text DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "identities_status_check" CHECK ("status" IN ('active', 'suspended'))
);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "identities_email_idx" ON "identities" (lower("email")) WHERE "email" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "identities_phone_idx" ON "identities" ("phone") WHERE "phone" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "identity_id" uuid;--> statement-breakpoint
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_identity_id_fk') THEN ALTER TABLE "users" ADD CONSTRAINT "users_identity_id_fk" FOREIGN KEY ("identity_id") REFERENCES "identities"("id") ON DELETE restrict; END IF; END $$;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "users_org_identity_idx" ON "users" ("org_id","identity_id") WHERE "identity_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "users_identity_idx" ON "users" ("identity_id");--> statement-breakpoint
-- One person may now hold active memberships in several organizations, so an
-- email is unique per organization (it is unique per person on identities).
DROP INDEX IF EXISTS "users_email_global_idx";--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "users_org_email_active_idx" ON "users" ("org_id", lower("email")) WHERE "active";--> statement-breakpoint
-- Backfill. Each person is keyed by their real email, else their phone, else
-- the row itself. Rows sharing a key become memberships of one identity; its
-- credentials come from the most recent active row with a password. A phone
-- shared by two different emails stays on the most recent active identity.
-- Sandbox shadow rows and AI agent rows get no identity of their own.
CREATE TEMP TABLE "identity_backfill" AS
SELECT u."id" AS "user_id",
	CASE
		WHEN u."email" IS NOT NULL AND u."email" <> '' AND u."email" NOT LIKE '%@phone-only.invalid' THEN 'e:' || lower(u."email")
		WHEN u."phone" IS NOT NULL AND u."phone" <> '' THEN 'p:' || u."phone"
		ELSE 'u:' || u."id"::text
	END AS "identity_key"
FROM "users" u
WHERE u."identity_id" IS NULL AND u."production_user_id" IS NULL AND u."role"::text <> 'agent';--> statement-breakpoint
CREATE TEMP TABLE "identity_keys" AS
SELECT k."identity_key", gen_random_uuid() AS "identity_id"
FROM (SELECT DISTINCT "identity_key" FROM "identity_backfill") k;--> statement-breakpoint
INSERT INTO "identities" ("id", "email", "phone", "name", "password_hash", "phone_verified_at", "created_at")
SELECT s."identity_id",
	s."email",
	CASE WHEN s."phone_rank" = 1 THEN s."phone" END,
	s."name",
	s."password_hash",
	CASE WHEN s."phone_rank" = 1 THEN s."phone_verified_at" END,
	s."created_at"
FROM (
	SELECT x.*, row_number() OVER (PARTITION BY x."phone" ORDER BY x."active" DESC, x."created_at" DESC) AS "phone_rank"
	FROM (
		SELECT DISTINCT ON (b."identity_key")
			k."identity_id",
			CASE WHEN b."identity_key" LIKE 'e:%' THEN lower(u."email") END AS "email",
			NULLIF(u."phone", '') AS "phone",
			u."name", u."password_hash", u."phone_verified_at", u."created_at", u."active"
		FROM "identity_backfill" b
		JOIN "identity_keys" k ON k."identity_key" = b."identity_key"
		JOIN "users" u ON u."id" = b."user_id"
		ORDER BY b."identity_key", u."active" DESC, (u."password_hash" IS NOT NULL) DESC, u."created_at" DESC
	) x
) s;--> statement-breakpoint
-- One person may already have two rows in one organization (an old inactive
-- one and a new one). Only the most recent active row of each person and
-- organization is linked; older duplicates stay unlinked and cannot sign in.
UPDATE "users" u SET "identity_id" = k."identity_id"
FROM "identity_backfill" b
JOIN "identity_keys" k ON k."identity_key" = b."identity_key"
WHERE u."id" = b."user_id"
	AND u."id" = (
		SELECT u2."id" FROM "users" u2
		JOIN "identity_backfill" b2 ON b2."user_id" = u2."id"
		WHERE b2."identity_key" = b."identity_key" AND u2."org_id" = u."org_id"
		ORDER BY u2."active" DESC, u2."created_at" DESC, u2."id"
		LIMIT 1
	);--> statement-breakpoint
UPDATE "users" s SET "identity_id" = p."identity_id"
FROM "users" p
WHERE s."production_user_id" = p."id" AND s."identity_id" IS NULL AND p."identity_id" IS NOT NULL;--> statement-breakpoint
DROP TABLE IF EXISTS "identity_keys";--> statement-breakpoint
DROP TABLE IF EXISTS "identity_backfill";--> statement-breakpoint
-- Registrations by a person who is already signed in reuse their identity.
ALTER TABLE "business_registrations" ADD COLUMN IF NOT EXISTS "identity_id" uuid;--> statement-breakpoint
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'business_registrations_identity_id_fk') THEN ALTER TABLE "business_registrations" ADD CONSTRAINT "business_registrations_identity_id_fk" FOREIGN KEY ("identity_id") REFERENCES "identities"("id") ON DELETE set null; END IF; END $$;--> statement-breakpoint
ALTER TABLE "business_registrations" ALTER COLUMN "password_hash" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "business_registrations" ALTER COLUMN "phone" DROP NOT NULL;
