-- Self-service onboarding (docs/adr/0062-onboarding-and-invitations.md).
-- business_registrations: a resumable, idempotent sign-up. The client's
-- secret registration key is stored only as a hash; resubmitting it returns
-- the same registration, so a weak connection never creates two companies.
CREATE TABLE IF NOT EXISTS "business_registrations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"key_hash" text NOT NULL,
	"business_name" text NOT NULL,
	"owner_name" text NOT NULL,
	"phone" text NOT NULL,
	"email" text,
	"password_hash" text NOT NULL,
	"business_info" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"locale" text DEFAULT 'fr' NOT NULL,
	"verification_channel" text NOT NULL,
	"verified_at" timestamp with time zone,
	"status" text DEFAULT 'pending_verification' NOT NULL,
	"org_id" uuid REFERENCES "orgs"("id") ON DELETE set null,
	"owner_user_id" uuid REFERENCES "users"("id") ON DELETE set null,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone
);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "business_registrations_key_idx" ON "business_registrations" ("key_hash");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "business_registrations_org_idx" ON "business_registrations" ("org_id") WHERE "org_id" IS NOT NULL;--> statement-breakpoint
-- organization_onboarding: setup progress the owner can complete or postpone.
CREATE TABLE IF NOT EXISTS "organization_onboarding" (
	"org_id" uuid PRIMARY KEY NOT NULL REFERENCES "orgs"("id") ON DELETE cascade,
	"status" text DEFAULT 'in_progress' NOT NULL,
	"steps" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"updated_by" uuid REFERENCES "users"("id") ON DELETE set null,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone
);--> statement-breakpoint
-- staff_invitations: bound to one organization. Only a token hash is stored;
-- knowing an organization id never grants anything.
CREATE TABLE IF NOT EXISTS "staff_invitations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL REFERENCES "orgs"("id") ON DELETE cascade,
	"name" text,
	"role" "user_role" NOT NULL,
	"channel" text NOT NULL,
	"email" text,
	"phone" text,
	"branch_access" text DEFAULT 'all' NOT NULL,
	"branch_ids" uuid[] DEFAULT '{}'::uuid[] NOT NULL,
	"token_hash" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"invited_by" uuid REFERENCES "users"("id") ON DELETE set null,
	"accepted_user_id" uuid REFERENCES "users"("id") ON DELETE set null,
	"accepted_at" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	"revoked_by" uuid REFERENCES "users"("id") ON DELETE set null,
	"send_count" integer DEFAULT 1 NOT NULL,
	"last_sent_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "staff_invitations_contact_check" CHECK ("email" IS NOT NULL OR "phone" IS NOT NULL)
);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "staff_invitations_token_idx" ON "staff_invitations" ("token_hash");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "staff_invitations_org_idx" ON "staff_invitations" ("org_id","status","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "staff_invitations_pending_email_idx" ON "staff_invitations" ("org_id", lower("email")) WHERE "status" = 'pending' AND "email" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "staff_invitations_pending_phone_idx" ON "staff_invitations" ("org_id","phone") WHERE "status" = 'pending' AND "phone" IS NOT NULL;
