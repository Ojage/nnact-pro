ALTER TABLE "jobs" ADD COLUMN IF NOT EXISTS "branch_id" uuid;--> statement-breakpoint
UPDATE "jobs" j SET "branch_id" = b."id" FROM "branches" b WHERE b."org_id" = j."org_id" AND b."is_default" AND j."branch_id" IS NULL;--> statement-breakpoint
UPDATE "jobs" j SET "branch_id" = (SELECT b."id" FROM "branches" b WHERE b."org_id" = j."org_id" ORDER BY b."created_at", b."id" LIMIT 1) WHERE j."branch_id" IS NULL;--> statement-breakpoint
ALTER TABLE "jobs" ALTER COLUMN "branch_id" SET NOT NULL;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "jobs_org_branch_idx" ON "jobs" ("org_id","branch_id");--> statement-breakpoint
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'jobs_branch_id_fk') THEN ALTER TABLE "jobs" ADD CONSTRAINT "jobs_branch_id_fk" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE restrict; END IF; END $$;
