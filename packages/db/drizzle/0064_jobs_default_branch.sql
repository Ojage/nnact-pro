CREATE OR REPLACE FUNCTION "nnact_set_job_default_branch"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
	target uuid;
BEGIN
	IF NEW."branch_id" IS NULL THEN
		SELECT b."id" INTO target FROM "branches" b WHERE b."org_id" = NEW."org_id" AND b."is_default" LIMIT 1;
		IF target IS NULL THEN
			INSERT INTO "branches" ("org_id", "public_id", "name", "is_default")
			VALUES (NEW."org_id", "nnact_new_branch_public_id"('Main Branch'), 'Main Branch', true)
			ON CONFLICT DO NOTHING
			RETURNING "id" INTO target;
		END IF;
		IF target IS NULL THEN
			SELECT b."id" INTO target FROM "branches" b WHERE b."org_id" = NEW."org_id" ORDER BY b."created_at", b."id" LIMIT 1;
		END IF;
		NEW."branch_id" := target;
	END IF;
	RETURN NEW;
END
$$;--> statement-breakpoint
DROP TRIGGER IF EXISTS "jobs_default_branch" ON "jobs";--> statement-breakpoint
CREATE TRIGGER "jobs_default_branch" BEFORE INSERT ON "jobs" FOR EACH ROW EXECUTE FUNCTION "nnact_set_job_default_branch"();