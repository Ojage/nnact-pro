// ONB-04: guided business setup. Each step saves into the organization's
// existing settings (business_settings and org columns), so the rest of the
// product reads it as before, then marks the checklist step done. Progress
// can be saved and resumed step by step. Amounts are FCFA, stored as cents.
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, orgs } from "@nnact/db";
import { mergeBusinessSettings } from "@nnact/shared";
import { recordAudit } from "../../../platform/audit/audit-log.js";
import { markStep } from "./setup-progress.js";
import type { GuidedSetupDTO, GuidedStepId } from "./guided-setup.types.js";
export type { GuidedSetupDTO, GuidedStepId } from "./guided-setup.types.js";

const TIME = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const FCFA = z.number().int().min(0).max(100_000_000);

export const GUIDED_STEP_SCHEMAS = {
  business_info: z.object({
    shortName: z.string().trim().max(40).nullable().optional(),
    publicPhone: z.string().trim().max(30).nullable().optional(),
    publicEmail: z.string().trim().email().max(320).nullable().optional(),
    publicAddress: z.string().trim().max(300).nullable().optional(),
    registrationNumber: z.string().trim().max(80).nullable().optional(),
  }).strict(),
  services: z.object({
    services: z.array(z.object({ name: z.string().trim().min(1).max(120), category: z.string().trim().max(60).nullable().optional(), price: FCFA.nullable().optional() }).strict()).max(200),
  }).strict(),
  labour_rates: z.object({ hourlyRate: FCFA.nullable(), calloutFee: FCFA.nullable() }).strict(),
  working_hours: z.object({
    timezone: z.string().trim().min(3).max(60).default("Africa/Douala"),
    workDays: z.array(z.enum(["mon", "tue", "wed", "thu", "fri", "sat", "sun"])).min(1).max(7),
    startTime: TIME,
    endTime: TIME,
  }).strict(),
  service_areas: z.object({ areas: z.array(z.string().trim().min(1).max(80)).max(100) }).strict(),
  payment_methods: z.object({ cash: z.boolean(), mobileMoney: z.boolean(), card: z.boolean(), bankTransfer: z.boolean() }).strict(),
  documents: z.object({
    invoiceDueDays: z.number().int().min(0).max(120).optional(),
    estimateExpirationDays: z.number().int().min(1).max(365).optional(),
    invoiceMessage: z.string().trim().max(500).optional(),
    paymentInstructions: z.string().trim().max(500).optional(),
  }).strict(),
} as const;

export function isGuidedStep(value: string): value is GuidedStepId {
  return value in GUIDED_STEP_SCHEMAS;
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

export async function guidedSetup(orgId: string): Promise<GuidedSetupDTO | null> {
  const [org] = await db.select().from(orgs).where(eq(orgs.id, orgId)).limit(1);
  if (!org) return null;
  const raw = record(org.businessSettings);
  const setup = record(raw.setup);
  const services = Array.isArray(setup.services) ? (setup.services as GuidedSetupDTO["services"]) : [];
  const rates = record(setup.labourRates);
  const methods = record(setup.paymentMethods);
  const settings = mergeBusinessSettings(raw);
  return {
    org: { name: org.name, shortName: org.shortName, publicPhone: org.publicPhone, publicEmail: org.publicEmail, publicAddress: org.publicAddress, registrationNumber: org.registrationNumber, timezone: org.timezone },
    settings,
    services,
    labourRates: {
      hourlyRate: typeof rates.hourlyRate === "number" ? rates.hourlyRate / 100 : null,
      calloutFee: typeof rates.calloutFee === "number" ? rates.calloutFee / 100 : null,
    },
    paymentMethods: {
      cash: typeof methods.cash === "boolean" ? methods.cash : settings.payments.allowManualCash,
      mobileMoney: methods.mobileMoney === true,
      card: typeof methods.card === "boolean" ? methods.card : settings.payments.onlinePaymentsEnabled,
      bankTransfer: methods.bankTransfer === true,
    },
  };
}

/** Saves one step and marks it done. `input` was validated with GUIDED_STEP_SCHEMAS[step]. */
export async function saveGuidedStep(orgId: string, userId: string, step: GuidedStepId, input: unknown): Promise<GuidedSetupDTO | null> {
  await db.transaction(async (tx) => {
    const [org] = await tx.select().from(orgs).where(eq(orgs.id, orgId)).for("update").limit(1);
    if (!org) return;
    const raw = record(org.businessSettings);
    const setup = record(raw.setup);
    const next: Record<string, unknown> = { ...raw };
    const orgPatch: Partial<typeof orgs.$inferInsert> = {};
    switch (step) {
      case "business_info": {
        const data = GUIDED_STEP_SCHEMAS.business_info.parse(input);
        for (const key of ["shortName", "publicPhone", "publicEmail", "publicAddress", "registrationNumber"] as const) {
          if (data[key] !== undefined) orgPatch[key] = data[key] || null;
        }
        break;
      }
      case "services": {
        const data = GUIDED_STEP_SCHEMAS.services.parse(input);
        next.setup = { ...setup, services: data.services.map((item) => ({ name: item.name, category: item.category ?? null, price: item.price ?? null })) };
        break;
      }
      case "labour_rates": {
        const data = GUIDED_STEP_SCHEMAS.labour_rates.parse(input);
        next.setup = {
          ...setup,
          labourRates: { hourlyRate: data.hourlyRate === null ? null : data.hourlyRate * 100, calloutFee: data.calloutFee === null ? null : data.calloutFee * 100 },
        };
        break;
      }
      case "working_hours": {
        const data = GUIDED_STEP_SCHEMAS.working_hours.parse(input);
        if (data.endTime <= data.startTime) throw Object.assign(new Error("The day must end after it starts."), { statusCode: 400 });
        next.businessHours = { ...record(raw.businessHours), ...data };
        orgPatch.timezone = data.timezone;
        break;
      }
      case "service_areas": {
        const data = GUIDED_STEP_SCHEMAS.service_areas.parse(input);
        next.serviceAreas = Array.from(new Set(data.areas));
        break;
      }
      case "payment_methods": {
        const data = GUIDED_STEP_SCHEMAS.payment_methods.parse(input);
        next.setup = { ...setup, paymentMethods: data };
        // Mobile money and card confirmations come only from the provider; this only says the business accepts them.
        next.payments = { ...record(raw.payments), allowManualCash: data.cash, onlinePaymentsEnabled: data.card || data.mobileMoney };
        break;
      }
      case "documents": {
        const data = GUIDED_STEP_SCHEMAS.documents.parse(input);
        const invoice = { ...record(raw.invoice) };
        if (data.invoiceDueDays !== undefined) Object.assign(invoice, data.invoiceDueDays === 0 ? { dueTerm: "on_receipt" } : { dueTerm: "net_days", netDays: data.invoiceDueDays });
        if (data.invoiceMessage !== undefined) invoice.defaultMessage = data.invoiceMessage;
        if (data.paymentInstructions !== undefined) invoice.paymentInstructions = data.paymentInstructions;
        next.invoice = invoice;
        if (data.estimateExpirationDays !== undefined) next.estimate = { ...record(raw.estimate), expirationDays: data.estimateExpirationDays };
        break;
      }
    }
    await tx.update(orgs).set({ ...orgPatch, businessSettings: next, updatedAt: new Date() }).where(eq(orgs.id, orgId));
    await recordAudit({ orgId, actorUserId: userId, action: "setup.step_saved", targetType: "org", targetId: orgId, details: { step } }, tx);
  });
  await markStep(orgId, userId, step, "done");
  return guidedSetup(orgId);
}
