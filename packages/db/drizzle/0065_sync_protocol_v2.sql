-- Sync protocol v2 foundation (docs/adr/0060-sync-protocol-v2.md).
-- Additive only: the v1 POST /api/sync keeps working.
--
-- sync_operations: the idempotency ledger. An accepted opId is recorded in the
-- same transaction as its write, so a resent op is answered as a duplicate and
-- never applied twice.
CREATE TABLE IF NOT EXISTS "sync_operations" (
	"org_id" uuid NOT NULL REFERENCES "orgs"("id") ON DELETE cascade,
	"op_id" text NOT NULL,
	"device_id" text,
	"actor_id" uuid,
	"branch_id" uuid,
	"table_name" text NOT NULL,
	"entity_id" uuid NOT NULL,
	"op_type" text NOT NULL,
	"status" text NOT NULL,
	"result" jsonb NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sync_operations_org_id_op_id_pk" PRIMARY KEY("org_id","op_id")
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "sync_operations_received_idx" ON "sync_operations" ("org_id","received_at");--> statement-breakpoint
-- sync_conflicts: review items. Both versions are kept until a person decides.
CREATE TABLE IF NOT EXISTS "sync_conflicts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL REFERENCES "orgs"("id") ON DELETE cascade,
	"branch_id" uuid REFERENCES "branches"("id") ON DELETE set null,
	"op_id" text NOT NULL,
	"device_id" text,
	"actor_id" uuid REFERENCES "users"("id") ON DELETE set null,
	"table_name" text NOT NULL,
	"entity_id" uuid NOT NULL,
	"op_type" text NOT NULL,
	"reason" text NOT NULL,
	"base_version" integer,
	"current_version" integer,
	"client_payload" jsonb NOT NULL,
	"server_row" jsonb,
	"conflicting_fields" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"resolution" text,
	"resolution_note" text,
	"resolved_by" uuid REFERENCES "users"("id") ON DELETE set null,
	"resolved_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "sync_conflicts_org_op_idx" ON "sync_conflicts" ("org_id","op_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "sync_conflicts_open_idx" ON "sync_conflicts" ("org_id","status","created_at");--> statement-breakpoint
-- sync_changes: the change feed behind bucket pulls. Written by triggers, so
-- every write path (REST routes, sync, agents, workers) feeds it. No foreign
-- key on org_id: it is a log, and rows written while an org is being deleted
-- must not fail that delete. Pruned by age; sync_retention records how far.
CREATE TABLE IF NOT EXISTS "sync_changes" (
	"seq" bigserial PRIMARY KEY NOT NULL,
	"tx_id" bigint DEFAULT (pg_current_xact_id()::text)::bigint NOT NULL,
	"org_id" uuid NOT NULL,
	"branch_id" uuid,
	"table_name" text NOT NULL,
	"entity_id" uuid NOT NULL,
	"op" text NOT NULL,
	"version" integer,
	"assignees" uuid[] DEFAULT '{}'::uuid[] NOT NULL,
	"changed_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "sync_changes_org_tx_idx" ON "sync_changes" ("org_id","tx_id","seq");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "sync_changes_changed_idx" ON "sync_changes" ("changed_at");--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "sync_retention" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"pruned_before_tx" bigint DEFAULT 0 NOT NULL,
	"pruned_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sync_retention_singleton" CHECK ("id" = 1)
);--> statement-breakpoint
INSERT INTO "sync_retention" ("id", "pruned_before_tx") VALUES (1, 0) ON CONFLICT DO NOTHING;--> statement-breakpoint
-- sync_devices: per-device checkpoints and the health beacon. Sent only to the
-- tenant's own server (no phone-home).
CREATE TABLE IF NOT EXISTS "sync_devices" (
	"org_id" uuid NOT NULL REFERENCES "orgs"("id") ON DELETE cascade,
	"device_id" text NOT NULL,
	"user_id" uuid REFERENCES "users"("id") ON DELETE set null,
	"platform" text,
	"app_version" text,
	"cursors" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"pending_ops" integer DEFAULT 0 NOT NULL,
	"oldest_pending_at" timestamp with time zone,
	"dead_letter_ops" integer DEFAULT 0 NOT NULL,
	"conflict_ops" integer DEFAULT 0 NOT NULL,
	"last_push_at" timestamp with time zone,
	"last_pull_at" timestamp with time zone,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sync_devices_org_id_device_id_pk" PRIMARY KEY("org_id","device_id")
);--> statement-breakpoint
CREATE OR REPLACE FUNCTION "nnact_record_sync_change"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
	r record;
	branch uuid;
	people uuid[] := '{}'::uuid[];
	kind text;
BEGIN
	IF TG_OP = 'DELETE' THEN
		r := OLD;
		kind := 'delete';
	ELSE
		r := NEW;
		kind := 'upsert';
	END IF;
	IF TG_TABLE_NAME = 'jobs' THEN
		branch := r.branch_id;
		IF TG_OP = 'UPDATE' THEN
			people := array_remove(ARRAY[OLD.assigned_to, NEW.assigned_to], NULL);
		ELSE
			people := array_remove(ARRAY[r.assigned_to], NULL);
		END IF;
	ELSIF TG_TABLE_NAME IN ('line_items', 'appointments', 'estimates', 'invoices') THEN
		SELECT j.branch_id INTO branch FROM jobs j WHERE j.id = r.job_id;
	ELSIF TG_TABLE_NAME = 'payments' THEN
		SELECT j.branch_id INTO branch FROM invoices i JOIN jobs j ON j.id = i.job_id WHERE i.id = r.invoice_id;
	END IF;
	INSERT INTO "sync_changes" ("org_id", "branch_id", "table_name", "entity_id", "op", "version", "assignees")
	VALUES (r.org_id, branch, TG_TABLE_NAME, r.id, kind, CASE WHEN kind = 'delete' THEN NULL ELSE r.version END, people);
	RETURN NULL;
END
$$;--> statement-breakpoint
DROP TRIGGER IF EXISTS "tg_jobs_sync_change" ON "jobs";--> statement-breakpoint
CREATE TRIGGER "tg_jobs_sync_change" AFTER INSERT OR UPDATE OR DELETE ON "jobs" FOR EACH ROW EXECUTE FUNCTION "nnact_record_sync_change"();--> statement-breakpoint
DROP TRIGGER IF EXISTS "tg_line_items_sync_change" ON "line_items";--> statement-breakpoint
CREATE TRIGGER "tg_line_items_sync_change" AFTER INSERT OR UPDATE OR DELETE ON "line_items" FOR EACH ROW EXECUTE FUNCTION "nnact_record_sync_change"();--> statement-breakpoint
DROP TRIGGER IF EXISTS "tg_appointments_sync_change" ON "appointments";--> statement-breakpoint
CREATE TRIGGER "tg_appointments_sync_change" AFTER INSERT OR UPDATE OR DELETE ON "appointments" FOR EACH ROW EXECUTE FUNCTION "nnact_record_sync_change"();--> statement-breakpoint
DROP TRIGGER IF EXISTS "tg_estimates_sync_change" ON "estimates";--> statement-breakpoint
CREATE TRIGGER "tg_estimates_sync_change" AFTER INSERT OR UPDATE OR DELETE ON "estimates" FOR EACH ROW EXECUTE FUNCTION "nnact_record_sync_change"();--> statement-breakpoint
DROP TRIGGER IF EXISTS "tg_invoices_sync_change" ON "invoices";--> statement-breakpoint
CREATE TRIGGER "tg_invoices_sync_change" AFTER INSERT OR UPDATE OR DELETE ON "invoices" FOR EACH ROW EXECUTE FUNCTION "nnact_record_sync_change"();--> statement-breakpoint
DROP TRIGGER IF EXISTS "tg_payments_sync_change" ON "payments";--> statement-breakpoint
CREATE TRIGGER "tg_payments_sync_change" AFTER INSERT OR UPDATE OR DELETE ON "payments" FOR EACH ROW EXECUTE FUNCTION "nnact_record_sync_change"();--> statement-breakpoint
DROP TRIGGER IF EXISTS "tg_customers_sync_change" ON "customers";--> statement-breakpoint
CREATE TRIGGER "tg_customers_sync_change" AFTER INSERT OR UPDATE OR DELETE ON "customers" FOR EACH ROW EXECUTE FUNCTION "nnact_record_sync_change"();
