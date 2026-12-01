// NNACT Pro relational schema — the field-service domain.
// Multi-tenant (org_id everywhere). Money stored as integer cents.
//
// Phase-1 modules covered: orgs, users/technicians, customers, properties,
// jobs (work orders), line items, estimates, invoices, payments, appointments.
// Each table maps to a practical field-service workflow so the remaining UI is mechanical.
//
// Phase-5a PR 1: added `version` + `updated_at` to hot-path tables for LWW sync
// conflict detection. Mobile can supply UUIDs so writes can be queued offline
// without a server round-trip.

import { sql } from "drizzle-orm";
import {
  pgTable,
  uuid,
  text,
  integer,
  timestamp,
  boolean,
  jsonb,
  pgEnum,
  index,
  uniqueIndex,
  customType,
  foreignKey,
} from "drizzle-orm/pg-core";

// drizzle 0.45 does not ship a bytea column type; define one mapping Buffer.
const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType: () => "bytea",
  toDriver: (value: Buffer) => value,
  fromDriver: (value: Buffer) => value,
});
import type { PortalLinkScope, PricingSnapshot, WalkthroughProgressMap } from "@nnact/shared";
import { identities } from "./identities.js";
export type { VerificationCode } from "./schema.types.js";

export const jobStatus = pgEnum("job_status", [
  "draft",
  "lead",
  "scheduled",
  "in_progress",
  "completed",
  "canceled",
]);
export const invoiceStatus = pgEnum("invoice_status", [
  "draft",
  "sent",
  "paid",
  "void",
]);
export const estimateStatus = pgEnum("estimate_status", [
  "draft",
  "sent",
  "approved",
  "declined",
  "expired",
]);
export const userRole = pgEnum("user_role", ["owner", "dispatcher", "secretary", "technician", "agent"]);

const id = () => uuid("id").primaryKey().defaultRandom();
const orgId = () =>
  uuid("org_id")
    .notNull()
    .references(() => orgs.id, { onDelete: "cascade" });
const ts = () => timestamp("created_at", { withTimezone: true }).defaultNow().notNull();
const version = () => integer("version").default(1).notNull();
const updatedAt = () => timestamp("updated_at", { withTimezone: true }).defaultNow().notNull();

export const orgs = pgTable("orgs", {
  id: id(),
  name: text("name").notNull(),
  /** Short display name, for example "NHARM"; the full name is shown where it fits. */
  shortName: text("short_name"),
  /** Google-style numeric organization id shown in place of the internal uuid. */
  publicId: text("public_id").default(sql`nnact_new_org_public_id()`).notNull(),
  timezone: text("timezone").default("America/New_York").notNull(),
  logoUrl: text("logo_url"),
  brandColor: text("brand_color").default("#22C55E").notNull(),
  documentFooter: text("document_footer"),
  registrationNumber: text("registration_number"),
  documentCategory: text("document_category"),
  signatoryName: text("signatory_name"),
  signatoryTitle: text("signatory_title"),
  signatureUrl: text("signature_url"),
  stampUrl: text("stamp_url"),
  documentTerms: jsonb("document_terms").$type<string[]>().default(sql`'[]'::jsonb`).notNull(),
  publicEmail: text("public_email"),
  publicPhone: text("public_phone"),
  publicAddress: text("public_address"),
  removeOpenFieldProAttribution: boolean("remove_openfieldpro_attribution").default(false).notNull(),
  businessSettings: jsonb("business_settings").$type<Record<string, unknown>>().default(sql`'{}'::jsonb`).notNull(),
  /** 'production' or 'sandbox'. A sandbox org is linked to its production org (migration 0067). */
  environment: text("environment").$type<"production" | "sandbox">().default("production").notNull(),
  /** Set only on a sandbox org: the production org it belongs to. */
  productionOrgId: uuid("production_org_id"),
  updatedAt: updatedAt(),
  createdAt: ts(),
});

export const users = pgTable(
  "users",
  {
    id: id(),
    orgId: orgId(),
    email: text("email").notNull(),
    /** E.164-ish phone number (e.g. 237XXXXXXXXX); nullable for password-only accounts. */
    phone: text("phone"),
    phoneVerifiedAt: timestamp("phone_verified_at", { withTimezone: true }),
    name: text("name").notNull(),
    role: userRole("role").default("technician").notNull(),
    /** Optional job title shown on profiles and dispatch (e.g. "Senior technician"). */
    title: text("title"),
    /** Short optional bio / about line a member can describe themselves with. */
    about: text("about"),
    /** Avatar served from /api/public/:orgId/avatar/:userId; null until uploaded. */
    profilePictureUrl: text("profile_picture_url"),
    passwordHash: text("password_hash"),
    /** 'all': every branch of the organization; 'specific': only its branch_memberships. */
    branchAccess: text("branch_access").$type<"all" | "specific">().default("all").notNull(),
    active: boolean("active").default(true).notNull(),
    mustChangePassword: boolean("must_change_password").default(false).notNull(),
    /** The person (identity) this membership belongs to (migration 0070). */
    identityId: uuid("identity_id").references(() => identities.id, { onDelete: "restrict" }),
    /** Set only on a sandbox shadow user: the real person it stands for. */
    productionUserId: uuid("production_user_id"),
    /** The environment this person last chose; each person chooses independently. */
    preferredEnvironment: text("preferred_environment").$type<"production" | "sandbox">().default("production").notNull(),
    /** Whether the owner let this person use the sandbox. Owners always may. */
    sandboxAccess: boolean("sandbox_access").default(false).notNull(),
    /** Per-user guided-walkthrough progress, keyed by walkthrough id. */
    walkthroughProgress: jsonb("walkthrough_progress")
      .$type<WalkthroughProgressMap>()
      .default(sql`'{}'::jsonb`)
      .notNull(),
    createdAt: ts(),
  },
  (t) => ({ orgEmail: index("users_org_email_idx").on(t.orgId, t.email) }),
);

export const verificationCodes = pgTable(
  "verification_codes",
  {
    id: id(),
    /** Purpose-scoped code target: "phone" | "email". */
    purpose: text("purpose").default("phone").notNull(),
    channel: text("channel").notNull(),
    /** Normalized recipient: E.164 phone number or lowercase email. */
    target: text("target").notNull(),
    /** Stores a SHA-256 hex hash of the code; the plaintext code is never persisted. */
    codeHash: text("code_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    /** Max attempts; consumed once verified or exhausted. */
    attempts: integer("attempts").default(0).notNull(),
    maxAttempts: integer("max_attempts").default(5).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: ts(),
  },
  (t) => ({
    targetPurpose: index("verification_codes_target_purpose_idx").on(t.target, t.purpose),
  }),
);

export const customers = pgTable(
  "customers",
  {
    id: id(),
    orgId: orgId(),
    name: text("name").notNull(),
    email: text("email"),
    phone: text("phone"),
    /** Normalized digits for WhatsApp/customer matching. Not unique: two customers may share a phone. */
    phoneE164: text("phone_e164"),
    company: text("company"),
    address: text("address"),
    notes: text("notes"),
    version: version(),
    updatedAt: updatedAt(),
    createdAt: ts(),
  },
  (t) => ({
    orgIdx: index("customers_org_idx").on(t.orgId),
    orgPhone: index("customers_org_phone_e164_idx").on(t.orgId, t.phoneE164),
  }),
);

export const properties = pgTable("properties", {
  id: id(),
  orgId: orgId(),
  customerId: uuid("customer_id")
    .notNull()
    .references(() => customers.id, { onDelete: "cascade" }),
  address: text("address").notNull(),
  lat: text("lat"),
  lng: text("lng"),
  createdAt: ts(),
});

export const jobs = pgTable(
  "jobs",
  {
    id: id(),
    orgId: orgId(),
    branchId: uuid("branch_id").notNull(),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "cascade" }),
    propertyId: uuid("property_id").references(() => properties.id, {
      onDelete: "set null",
    }),
    assignedTo: uuid("assigned_to").references(() => users.id, {
      onDelete: "set null",
    }),
    /** Human-readable per-organization work order number (e.g. JOB-1001). Generated server-side. */
    number: text("number"),
    title: text("title").notNull(),
    description: text("description"),
    status: jobStatus("status").default("lead").notNull(),
    /** How the job entered the system — "staff" (in-house) or "customer_request" (public booking form). */
    source: text("source").default("staff").notNull(),
    /**
     * Work-type discriminator. Standard repairs keep `"standard"`; a comeback
     * (quality follow-up) is `"comeback"` and links back to its original job
     * via `comebackCaseId` + `originalJobId`.
     */
    jobType: text("job_type").default("standard").notNull(),
    /** The comeback quality case this job is the operational visit for. */
    comebackCaseId: uuid("comeback_case_id"),
    /** The original repair job this job is a repeat/comeback visit of. */
    originalJobId: uuid("original_job_id"),
    serviceCategory: text("service_category"),
    serviceAddress: text("service_address"),
    town: text("town"),
    neighborhood: text("neighborhood"),
    landmark: text("landmark"),
    zone: text("zone"),
    preferredDate: text("preferred_date"),
    preferredTime: text("preferred_time"),
    /** SHA-256 of the customer-facing tracking token. Never stored in plain text. */
    trackingTokenHash: text("tracking_token_hash"),
    /** True while a job is an unreviewed AI intake draft. Drafts have no job number. */
    agentDraft: boolean("agent_draft").default(false).notNull(),
    agentRejectedAt: timestamp("agent_rejected_at", { withTimezone: true }),
    agentRejectionReason: text("agent_rejection_reason"),
    agentConversationId: uuid("agent_conversation_id"),
    /** Set when a dispatcher approved an intake draft: whether they changed its fields first. */
    agentDraftEdited: boolean("agent_draft_edited"),
    scheduledAt: timestamp("scheduled_at", { withTimezone: true }),
    total: integer("total").default(0).notNull(),
    laborCostCents: integer("labor_cost_cents").default(0).notNull(),
    /** Advance received from the customer for this job (dispatcher quick-money snapshot, in cents). */
    advanceReceivedCents: integer("advance_received_cents").default(0).notNull(),
    /** Balance the customer still owes on this job after the advance (quick-money snapshot, in cents). */
    customerBalanceCents: integer("customer_balance_cents").default(0).notNull(),
    /** Money set aside from this job to cover expenses (quick-money snapshot, in cents). */
    expenseAllowanceCents: integer("expense_allowance_cents").default(0).notNull(),
    version: version(),
    updatedAt: updatedAt(),
    createdAt: ts(),
  },
  (t) => ({
    orgStatus: index("jobs_org_status_idx").on(t.orgId, t.status),
    orgBranch: index("jobs_org_branch_idx").on(t.orgId, t.branchId),
    orgAssigned: index("jobs_org_assigned_idx").on(t.orgId, t.assignedTo, t.scheduledAt),
    sched: index("jobs_scheduled_idx").on(t.scheduledAt),
    tracking: uniqueIndex("jobs_tracking_hash_idx").on(t.trackingTokenHash),
    orgNumber: uniqueIndex("jobs_org_number_idx").on(t.orgId, t.number),
    comebackCase: index("jobs_comeback_case_idx").on(t.orgId, t.comebackCaseId),
    originalJob: index("jobs_original_job_idx").on(t.orgId, t.originalJobId),
    originalJobRef: foreignKey({
      name: "jobs_original_job_id_jobs_id_fk",
      columns: [t.originalJobId],
      foreignColumns: [t.id],
    }),
  }),
);

/**
 * Immutable job-status timeline. One row per transition (including creation).
 * Drives the audit trail and renders the full lifecycle on the device.
 */
export const jobStatusHistory = pgTable(
  "job_status_history",
  {
    id: id(),
    orgId: orgId(),
    jobId: uuid("job_id")
      .notNull()
      .references(() => jobs.id, { onDelete: "cascade" }),
    fromStatus: jobStatus("from_status"),
    toStatus: jobStatus("to_status").notNull(),
    changedBy: uuid("changed_by").references(() => users.id, {
      onDelete: "set null",
    }),
    reason: text("reason"),
    createdAt: ts(),
  },
  (t) => ({
    jobTimeline: index("job_status_history_job_idx").on(t.orgId, t.jobId, t.createdAt),
  }),
);

export const lineItems = pgTable("line_items", {
  id: id(),
  orgId: orgId(),
  jobId: uuid("job_id")
    .notNull()
    .references(() => jobs.id, { onDelete: "cascade" }),
  description: text("description").notNull(),
  quantity: integer("quantity").default(1).notNull(),
  unitPrice: integer("unit_price").default(0).notNull(),
  unitCost: integer("unit_cost").default(0).notNull(),
  unit: text("unit"),
  version: version(),
  updatedAt: updatedAt(),
  createdAt: ts(),
});
export const estimates = pgTable("estimates", {
  id: id(),
  orgId: orgId(),
  jobId: uuid("job_id")
    .notNull()
    .references(() => jobs.id, { onDelete: "cascade" }),
  number: text("number").notNull().default("EST-1000"),
  total: integer("total").default(0).notNull(),
  accepted: boolean("accepted").default(false).notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  acceptedAt: timestamp("accepted_at", { withTimezone: true }),
  acceptedByName: text("accepted_by_name"),
  acceptedMethod: text("accepted_method"),
  status: estimateStatus("status").default("draft").notNull(),
  pricing: jsonb("pricing").$type<PricingSnapshot | null>(),
  selectedOptionId: uuid("selected_option_id"),
  scope: text("scope"),
  internalNotes: text("internal_notes"),
  recommendations: text("recommendations"),
  exclusions: text("exclusions"),
  revision: integer("revision").default(1).notNull(),
  signatureName: text("signature_name"),
  sentAt: timestamp("sent_at", { withTimezone: true }),
  declinedAt: timestamp("declined_at", { withTimezone: true }),
  copiedToJobAt: timestamp("copied_to_job_at", { withTimezone: true }),
  depositCents: integer("deposit_cents").default(0).notNull(),
  depositInvoiceId: uuid("deposit_invoice_id").references(() => invoices.id, { onDelete: "set null" }),
  version: version(),
  updatedAt: updatedAt(),
  createdAt: ts(),
});

export const estimateOptions = pgTable(
  "estimate_options",
  {
    id: id(),
    orgId: orgId(),
    estimateId: uuid("estimate_id")
      .notNull()
      .references(() => estimates.id, { onDelete: "cascade" }),
    label: text("label").notNull(),
    recommended: boolean("recommended").default(false).notNull(),
    position: integer("position").default(0).notNull(),
    total: integer("total").default(0).notNull(),
    pricing: jsonb("pricing").$type<PricingSnapshot | null>(),
    createdAt: ts(),
    updatedAt: updatedAt(),
  },
  (t) => ({
    estimatePosition: uniqueIndex("estimate_options_position_idx").on(t.estimateId, t.position),
    orgEstimate: index("estimate_options_org_estimate_idx").on(t.orgId, t.estimateId),
  }),
);

export const estimateOptionLineItems = pgTable(
  "estimate_option_line_items",
  {
    id: id(),
    orgId: orgId(),
    optionId: uuid("option_id")
      .notNull()
      .references(() => estimateOptions.id, { onDelete: "cascade" }),
    description: text("description").notNull(),
    quantity: integer("quantity").default(1).notNull(),
    unitPrice: integer("unit_price").default(0).notNull(),
    unitCost: integer("unit_cost").default(0).notNull(),
    unit: text("unit"),
    position: integer("position").default(0).notNull(),
    createdAt: ts(),
    updatedAt: updatedAt(),
  },
  (t) => ({ orgOption: index("estimate_option_lines_org_option_idx").on(t.orgId, t.optionId) }),
);

export const invoices = pgTable(
  "invoices",
  {
    id: id(),
    orgId: orgId(),
    jobId: uuid("job_id")
      .notNull()
      .references(() => jobs.id, { onDelete: "cascade" }),
    estimateId: uuid("estimate_id"),
    number: text("number").notNull(),
    status: invoiceStatus("status").default("draft").notNull(),
    total: integer("total").default(0).notNull(),
    pricing: jsonb("pricing").$type<PricingSnapshot | null>(),
    dueAt: timestamp("due_at", { withTimezone: true }),
    version: version(),
    updatedAt: updatedAt(),
    createdAt: ts(),
  },
  (t) => ({ orgStatus: index("invoices_org_status_idx").on(t.orgId, t.status) }),
);

export const invoiceLineItems = pgTable(
  "invoice_line_items",
  {
    id: id(),
    orgId: orgId(),
    invoiceId: uuid("invoice_id")
      .notNull()
      .references(() => invoices.id, { onDelete: "cascade" }),
    description: text("description").notNull(),
    quantity: integer("quantity").default(1).notNull(),
    unitPrice: integer("unit_price").default(0).notNull(),
    unitCost: integer("unit_cost").default(0).notNull(),
    unit: text("unit"),
    position: integer("position").default(0).notNull(),
    createdAt: ts(),
    updatedAt: updatedAt(),
  },
  (t) => ({ orgInvoice: index("invoice_line_items_org_invoice_idx").on(t.orgId, t.invoiceId) }),
);

export const payments = pgTable("payments", {
  id: id(),
  orgId: orgId(),
  invoiceId: uuid("invoice_id")
    .notNull()
    .references(() => invoices.id, { onDelete: "cascade" }),
  amount: integer("amount").notNull(),
  method: text("method").default("manual").notNull(),
  reference: text("reference"),
  paidAt: timestamp("paid_at", { withTimezone: true }).defaultNow().notNull(),
  version: version(),
  updatedAt: updatedAt(),
});

export const appointments = pgTable(
  "appointments",
  {
    id: id(),
    orgId: orgId(),
    jobId: uuid("job_id")
      .notNull()
      .references(() => jobs.id, { onDelete: "cascade" }),
    technicianId: uuid("technician_id").references(() => users.id, { onDelete: "set null" }),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    version: version(),
    updatedAt: updatedAt(),
    createdAt: ts(),
  },
  (t) => ({
    orgStart: index("appointments_org_starts_idx").on(t.orgId, t.startsAt),
    orgTechnicianStart: index("appointments_org_technician_starts_idx").on(t.orgId, t.technicianId, t.startsAt),
    job: index("appointments_job_idx").on(t.jobId),
  }),
);

export const recurringJobs = pgTable("recurring_jobs", {
  id: id(),
  orgId: orgId(),
  customerId: uuid("customer_id")
    .notNull()
    .references(() => customers.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  intervalDays: integer("interval_days").notNull(),
  nextRunAt: timestamp("next_run_at", { withTimezone: true }).notNull(),
  active: boolean("active").default(true).notNull(),
  rrule: text("rrule"),
  scheduledTime: text("scheduled_time"),
  createdAt: ts(),
});

export const reviews = pgTable("reviews", {
  id: id(),
  orgId: orgId(),
  jobId: uuid("job_id")
    .notNull()
    .references(() => jobs.id, { onDelete: "cascade" }),
  rating: integer("rating").notNull(),
  comment: text("comment"),
  reply: text("reply"),
  createdAt: ts(),
});

export const activities = pgTable(
  "activities",
  {
    id: id(),
    orgId: orgId(),
    customerId: uuid("customer_id").references(() => customers.id, { onDelete: "cascade" }),
    jobId: uuid("job_id").references(() => jobs.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    summary: text("summary").notNull(),
    createdAt: ts(),
  },
  (t) => ({
    cust: index("activities_customer_idx").on(t.orgId, t.customerId, t.createdAt),
    job: index("activities_job_idx").on(t.jobId),
  }),
);

export const photoCategory = pgEnum("photo_category", [
  "nameplate",
  "before_repair",
  "after_repair",
  "component",
  "board",
  "wiring",
  "damage",
  "measurement",
  "part",
  "other",
]);

export const photos = pgTable(
  "photos",
  {
    id: uuid("id").primaryKey(),
    orgId: orgId(),
    jobId: uuid("job_id")
      .notNull()
      .references(() => jobs.id, { onDelete: "cascade" }),
    objectKey: text("object_key").notNull(),
    contentType: text("content_type").notNull(),
    fileName: text("file_name"),
    fileSize: integer("file_size"),
    category: photoCategory("category").default("other").notNull(),
    equipmentId: uuid("equipment_id"),
    uploadedAt: timestamp("uploaded_at", { withTimezone: true }).defaultNow().notNull(),
    createdAt: ts(),
  },
  (t) => ({ job: index("photos_job_idx").on(t.orgId, t.jobId) }),
);

export const jobVoiceNotes = pgTable(
  "job_voice_notes",
  {
    id: id(),
    orgId: orgId(),
    jobId: uuid("job_id")
      .notNull()
      .references(() => jobs.id, { onDelete: "cascade" }),
    authorUserId: uuid("author_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    objectKey: text("object_key").notNull(),
    contentType: text("content_type").notNull(),
    fileName: text("file_name"),
    fileSize: integer("file_size"),
    durationMs: integer("duration_ms").notNull().default(0),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: ts(),
  },
  (t) => ({
    job: index("job_voice_notes_job_idx").on(t.orgId, t.jobId),
    author: index("job_voice_notes_author_idx").on(t.orgId, t.authorUserId),
  }),
);

export const equipmentAssetStatus = pgEnum("equipment_status", [
  "operational",
  "requires_attention",
  "under_repair",
  "offline",
  "retired",
]);

export const equipment = pgTable(
  "equipment",
  {
    id: id(),
    orgId: orgId(),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "cascade" }),
    propertyId: uuid("property_id").references(() => properties.id, { onDelete: "set null" }),
    equipmentModelId: uuid("equipment_model_id"),
    type: text("type").notNull(),
    make: text("make"),
    model: text("model"),
    serialNumber: text("serial_number"),
    assetTag: text("asset_tag"),
    capacity: text("capacity"),
    installDate: timestamp("install_date", { withTimezone: true }),
    warrantyExpiry: timestamp("warranty_expiry", { withTimezone: true }),
    condition: text("condition"),
    lastMaintenance: timestamp("last_maintenance", { withTimezone: true }),
    nextMaintenance: timestamp("next_maintenance", { withTimezone: true }),
    status: equipmentAssetStatus("status").default("operational").notNull(),
    nameplatePhotoId: uuid("nameplate_photo_id"),
    notes: text("notes"),
    createdAt: ts(),
  },
  (t) => ({
    customer: index("equipment_customer_idx").on(t.orgId, t.customerId),
    model: index("equipment_model_idx").on(t.orgId, t.equipmentModelId),
    serial: index("equipment_serial_idx").on(t.orgId, t.serialNumber),
  }),
);

export const notifications = pgTable(
  "notifications",
  {
    id: id(),
    orgId: orgId(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    title: text("title").notNull(),
    body: text("body"),
    link: text("link"),
    read: boolean("read").default(false).notNull(),
    createdAt: ts(),
  },
  (t) => ({ userUnread: index("notifications_user_unread_idx").on(t.userId, t.read, t.createdAt) }),
);

export const devicePushTokens = pgTable(
  "device_push_tokens",
  {
    id: id(),
    orgId: orgId(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    platform: text("platform").notNull(),
    provider: text("provider").notNull().default("fcm"),
    token: text("token").notNull(),
    updatedAt: updatedAt(),
    createdAt: ts(),
  },
  (t) => ({
    tokenUnique: uniqueIndex("device_push_tokens_token_idx").on(t.token),
    userIdx: index("device_push_tokens_user_idx").on(t.orgId, t.userId),
  }),
);

export const catalogCategories = pgTable(
  "catalog_categories",
  {
    id: id(),
    orgId: orgId(),
    name: text("name").notNull(),
    description: text("description"),
    createdAt: ts(),
  },
  (t) => ({ orgName: uniqueIndex("catalog_categories_org_name_idx").on(t.orgId, t.name) }),
);

export const catalogItems = pgTable(
  "catalog_items",
  {
    id: id(),
    orgId: orgId(),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => catalogCategories.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    priceCents: integer("price_cents").default(0).notNull(),
    costCents: integer("cost_cents").default(0).notNull(),
    taxable: boolean("taxable").default(true).notNull(),
    active: boolean("active").default(true).notNull(),
    createdAt: ts(),
  },
  (t) => ({
    orgActive: index("catalog_items_org_active_idx").on(t.orgId, t.active),
    category: index("catalog_items_category_idx").on(t.categoryId),
  }),
);

export const plugins = pgTable(
  "plugins",
  {
    id: id(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    description: text("description"),
    version: text("version").default("1.0.0").notNull(),
    author: text("author"),
    iconUrl: text("icon_url"),
    webhookUrl: text("webhook_url"),
    events: jsonb("events").$type<string[]>().default(sql`'[]'::jsonb`).notNull(),
    scopes: jsonb("scopes").$type<string[]>().default(sql`'[]'::jsonb`).notNull(),
    transform: text("transform").default("identity").notNull(),
    firstParty: boolean("first_party").default(false).notNull(),
    createdAt: ts(),
  },
  (t) => ({ slug: uniqueIndex("plugins_slug_idx").on(t.slug) }),
);

export const pluginInstalls = pgTable(
  "plugin_installs",
  {
    id: id(),
    orgId: orgId(),
    pluginId: uuid("plugin_id")
      .notNull()
      .references(() => plugins.id, { onDelete: "cascade" }),
    enabled: boolean("enabled").default(true).notNull(),
    config: jsonb("config").$type<Record<string, unknown>>().default(sql`'{}'::jsonb`).notNull(),
    webhookUrl: text("webhook_url"),
    webhookSecret: text("webhook_secret").notNull(),
    installedAt: timestamp("installed_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({ orgPlugin: uniqueIndex("plugin_installs_org_plugin_idx").on(t.orgId, t.pluginId) }),
);

export const apiTokens = pgTable(
  "api_tokens",
  {
    id: id(),
    orgId: orgId(),
    installId: uuid("install_id").references(() => pluginInstalls.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    tokenHash: text("token_hash").notNull(),
    prefix: text("prefix").notNull(),
    scopes: jsonb("scopes").$type<string[]>().default(sql`'[]'::jsonb`).notNull(),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: ts(),
  },
  (t) => ({ tokenHash: uniqueIndex("api_tokens_hash_idx").on(t.tokenHash) }),
);

export const pluginEvents = pgTable(
  "plugin_events",
  {
    id: id(),
    orgId: orgId(),
    installId: uuid("install_id")
      .notNull()
      .references(() => pluginInstalls.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>().default(sql`'{}'::jsonb`).notNull(),
    status: text("status").default("pending").notNull(),
    attempts: integer("attempts").default(0).notNull(),
    responseStatus: integer("response_status"),
    error: text("error"),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
    nextAttemptAt: timestamp("next_attempt_at", { withTimezone: true }),
    createdAt: ts(),
  },
  (t) => ({
    install: index("plugin_events_install_idx").on(t.installId, t.createdAt),
    retry: index("plugin_events_retry_idx").on(t.status, t.nextAttemptAt),
  }),
);

export const portalLinks = pgTable(
  "portal_links",
  {
    id: id(),
    orgId: orgId(),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    tokenPrefix: text("token_prefix").notNull(),
    tokenCipher: text("token_cipher"),
    scopes: jsonb("scopes").$type<PortalLinkScope[]>().default(sql`'[]'::jsonb`).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
    sentCount: integer("sent_count").default(0).notNull(),
    lastSentAt: timestamp("last_sent_at", { withTimezone: true }),
    createdAt: ts(),
  },
  (t) => ({
    tokenHash: uniqueIndex("portal_links_hash_idx").on(t.tokenHash),
    orgCustomer: index("portal_links_org_customer_idx").on(t.orgId, t.customerId),
  }),
);

export const messageLogs = pgTable(
  "message_logs",
  {
    id: id(),
    orgId: orgId(),
    kind: text("kind").notNull(),
    documentId: uuid("document_id").notNull(),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "cascade" }),
    recipient: text("recipient").notNull(),
    subject: text("subject").notNull(),
    body: text("body").notNull(),
    status: text("status").default("pending").notNull(),
    attempts: integer("attempts").default(0).notNull(),
    messageId: text("message_id"),
    error: text("error"),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    lastAttemptAt: timestamp("last_attempt_at", { withTimezone: true }),
    version: version(),
    updatedAt: updatedAt(),
    createdAt: ts(),
  },
  (t) => ({
    orgDocument: index("message_logs_org_document_idx").on(t.orgId, t.kind, t.documentId),
  }),
);

// Newsletter / mailing-list subscription lifecycle.
export const newsletterStatus = pgEnum("newsletter_status", [
  "subscribed",
  "unsubscribed",
  "bounced",
]);

export const newsletterSubscribers = pgTable(
  "newsletter_subscribers",
  {
    id: id(),
    orgId: orgId(),
    // Normalized to lowercase before insert; unique per org so a person can
    // receive marketing for each business they follow but never duplicate.
    email: text("email").notNull(),
    name: text("name"),
    // Optional WhatsApp number (E.164-ish) captured for staff/broadcast follow-up.
    phone: text("phone"),
    // Preferred delivery channels, e.g. ["email","whatsapp"]. Stored as a text
    // array (Postgres text[]) — kept simple and portable; validated in the API.
    channels: text("channels").array().notNull().default(["email"]),
    // Which surface created the subscription (footer, home cta, contact, booking).
    source: text("source").default("footer").notNull(),
    status: newsletterStatus("status").default("subscribed").notNull(),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    unsubscribedAt: timestamp("unsubscribed_at", { withTimezone: true }),
    lastSentAt: timestamp("last_sent_at", { withTimezone: true }),
    version: version(),
    updatedAt: updatedAt(),
    createdAt: ts(),
  },
  (t) => ({
    orgEmail: uniqueIndex("newsletter_subscribers_org_email_idx").on(t.orgId, t.email),
    orgEmailStatus: index("newsletter_subscribers_org_status_idx").on(t.orgId, t.status),
  }),
);

export const documents = pgTable(
  "documents",
  {
    id: id(),
    orgId: orgId(),
    kind: text("kind").notNull(),
    documentId: uuid("document_id").notNull(),
    filename: text("filename").notNull(),
    mime: text("mime").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    sha256: text("sha256").notNull(),
    // Generated server-side and immutable once stored, so the bytea lives in
    // the database and is covered by database backups.
    data: bytea("data").notNull(),
    version: version(),
    updatedAt: updatedAt(),
    createdAt: ts(),
  },
  (t) => ({
    orgDocument: uniqueIndex("documents_org_kind_document_idx").on(t.orgId, t.kind, t.documentId),
  }),
);
