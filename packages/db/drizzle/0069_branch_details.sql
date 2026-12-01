-- ONB-03 branch management: each branch gets a code, address, location,
-- contacts, an operational status, a manager and branch-level settings.
-- Branches stay inside their organization: no financial identity of their own.
ALTER TABLE "branches" ADD COLUMN IF NOT EXISTS "code" text;--> statement-breakpoint
ALTER TABLE "branches" ADD COLUMN IF NOT EXISTS "address" text;--> statement-breakpoint
ALTER TABLE "branches" ADD COLUMN IF NOT EXISTS "city" text;--> statement-breakpoint
ALTER TABLE "branches" ADD COLUMN IF NOT EXISTS "latitude" double precision;--> statement-breakpoint
ALTER TABLE "branches" ADD COLUMN IF NOT EXISTS "longitude" double precision;--> statement-breakpoint
ALTER TABLE "branches" ADD COLUMN IF NOT EXISTS "phone" text;--> statement-breakpoint
ALTER TABLE "branches" ADD COLUMN IF NOT EXISTS "email" text;--> statement-breakpoint
ALTER TABLE "branches" ADD COLUMN IF NOT EXISTS "status" text DEFAULT 'active' NOT NULL;--> statement-breakpoint
ALTER TABLE "branches" ADD COLUMN IF NOT EXISTS "manager_user_id" uuid;--> statement-breakpoint
ALTER TABLE "branches" ADD COLUMN IF NOT EXISTS "settings" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'branches_manager_user_id_fk') THEN ALTER TABLE "branches" ADD CONSTRAINT "branches_manager_user_id_fk" FOREIGN KEY ("manager_user_id") REFERENCES "users"("id") ON DELETE set null; END IF; END $$;--> statement-breakpoint
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'branches_status_check') THEN ALTER TABLE "branches" ADD CONSTRAINT "branches_status_check" CHECK ("status" IN ('active', 'inactive')); END IF; END $$;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "branches_org_code_idx" ON "branches" ("org_id", lower("code")) WHERE "code" IS NOT NULL;
