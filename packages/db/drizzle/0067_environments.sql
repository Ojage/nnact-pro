-- Environments (docs/adr/0061-environments-as-linked-organizations.md).
-- A sandbox is its own organization row linked to the production one, so the
-- org_id scoping every query already applies isolates sandbox data by
-- construction. Production rows keep environment = 'production'.
ALTER TABLE "orgs" ADD COLUMN IF NOT EXISTS "environment" text DEFAULT 'production' NOT NULL;--> statement-breakpoint
ALTER TABLE "orgs" ADD COLUMN IF NOT EXISTS "production_org_id" uuid;--> statement-breakpoint
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orgs_environment_check') THEN ALTER TABLE "orgs" ADD CONSTRAINT "orgs_environment_check" CHECK ("environment" IN ('production', 'sandbox')); END IF; END $$;--> statement-breakpoint
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orgs_production_org_id_fk') THEN ALTER TABLE "orgs" ADD CONSTRAINT "orgs_production_org_id_fk" FOREIGN KEY ("production_org_id") REFERENCES "orgs"("id") ON DELETE cascade; END IF; END $$;--> statement-breakpoint
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orgs_sandbox_link_check') THEN ALTER TABLE "orgs" ADD CONSTRAINT "orgs_sandbox_link_check" CHECK (("environment" = 'sandbox') = ("production_org_id" IS NOT NULL)); END IF; END $$;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "orgs_production_org_idx" ON "orgs" ("production_org_id") WHERE "production_org_id" IS NOT NULL;--> statement-breakpoint
-- Sandbox staff are shadow users of the sandbox org, linked to the real person.
-- They have no password and cannot sign in directly.
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "production_user_id" uuid;--> statement-breakpoint
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_production_user_id_fk') THEN ALTER TABLE "users" ADD CONSTRAINT "users_production_user_id_fk" FOREIGN KEY ("production_user_id") REFERENCES "users"("id") ON DELETE cascade; END IF; END $$;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "users_org_production_user_idx" ON "users" ("org_id","production_user_id") WHERE "production_user_id" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "preferred_environment" text DEFAULT 'production' NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "sandbox_access" boolean DEFAULT false NOT NULL;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "sandbox_settings" (
	"org_id" uuid PRIMARY KEY NOT NULL REFERENCES "orgs"("id") ON DELETE cascade,
	"enabled" boolean DEFAULT false NOT NULL,
	"sandbox_org_id" uuid REFERENCES "orgs"("id") ON DELETE set null,
	"reset_count" integer DEFAULT 0 NOT NULL,
	"last_reset_at" timestamp with time zone,
	"updated_by" uuid REFERENCES "users"("id") ON DELETE set null,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
