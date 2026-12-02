// ONB-01: self-service company registration.
//
// The client generates a secret registration key and sends it with every
// call. Only its hash is stored. Resubmitting the key returns the same
// registration, so a dropped connection or a double tap never creates two
// companies. The organization, its Main Branch (database trigger) and the
// owner are created in one transaction, after the contact is verified.
// Account creation needs the server: nothing here works offline, and the
// apps say so.
import { createHash } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { branches, businessRegistrations, db, identities, organizationOnboarding, orgs, users } from "@nnact/db";
import type { Queryable } from "@nnact/db";
import {
  isPlausiblePhone,
  maskEmail,
  maskPhone,
  normalizePhone,
  placeholderEmailForPhone,
  validatePasswordStrength,
} from "@nnact/shared";
import type { BusinessRegistration } from "@nnact/db";
import type { RegistrationStatusDTO } from "@nnact/shared";
import { hashPassword } from "../../../platform/auth/credentials.js";
import { identityByContact } from "../../../platform/auth/identity.js";
import { recordAudit } from "../../../platform/audit/audit-log.js";
import { isSmsConfigured, requestOtp, resolveSmtpConfig, verifyOtp } from "../../communications/index.js";
import type {
  CompleteRegistrationResult,
  RegistrationFailure,
  StartRegistrationInput,
  StartRegistrationResult,
} from "./registration.types.js";
export type { CompleteRegistrationResult, StartRegistrationInput, StartRegistrationResult } from "./registration.types.js";

/** A completed registration can re-issue its owner session this long, for a client whose response was lost. */
const REPLAY_WINDOW_MS = 24 * 60 * 60 * 1000;

export function hashRegistrationKey(key: string): string {
  return createHash("sha256").update(`registration:${key}`).digest("hex");
}

function fail(code: RegistrationFailure["code"], errorCode: string, error: string): RegistrationFailure {
  return { ok: false, code, error, errorCode };
}

/** Whether contact verification may be skipped: only when the operator turned it off. */
function verificationOff(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.NNPONBOARDING_VERIFICATION === "off";
}

async function pickChannel(email: string | null): Promise<"phone" | "email" | "none" | null> {
  if (verificationOff()) return "none";
  if (await isSmsConfigured()) return "phone";
  if (email && resolveSmtpConfig()) return "email";
  // Outside production the OTP module returns a dev code instead of sending.
  return process.env.NODE_ENV === "production" ? null : "phone";
}

function target(registration: Pick<BusinessRegistration, "verificationChannel" | "phone" | "email">): string {
  return registration.verificationChannel === "email" ? (registration.email ?? "") : (registration.phone ?? "");
}

function statusOf(registration: BusinessRegistration): RegistrationStatusDTO {
  const channel = registration.verificationChannel;
  return {
    registrationId: registration.id,
    status: registration.status,
    channel,
    maskedTarget:
      channel === "none" ? null : channel === "email" && registration.email ? maskEmail(registration.email) : maskPhone(registration.phone ?? ""),
  };
}

/** Whether a person (identity) already owns this phone or email. They must sign in instead. */
async function contactTaken(phone: string | null, email: string | null, writer: Queryable = db): Promise<"phone" | "email" | null> {
  if (phone && (await identityByContact({ phone }, writer))) return "phone";
  if (email && (await identityByContact({ email }, writer))) return "email";
  // Accounts created before identities existed are found through their membership rows.
  if (phone) {
    const [row] = await writer.select({ id: users.id }).from(users).where(and(eq(users.phone, phone), eq(users.active, true))).limit(1);
    if (row) return "phone";
  }
  if (email) {
    const [row] = await writer.select({ id: users.id }).from(users).where(and(eq(users.email, email), eq(users.active, true))).limit(1);
    if (row) return "email";
  }
  return null;
}

async function sendCode(registration: BusinessRegistration): Promise<Pick<RegistrationStatusDTO, "delivery" | "devCode">> {
  if (registration.verificationChannel === "none") return { delivery: "not_required" };
  try {
    const sent = await requestOtp(target(registration), registration.verificationChannel, "registration");
    if (!sent.sent) return { delivery: "failed" };
    return sent.devCode ? { delivery: "sent", devCode: sent.devCode } : { delivery: "sent" };
  } catch {
    return { delivery: "failed" };
  }
}

export async function findRegistration(key: string): Promise<BusinessRegistration | null> {
  const [row] = await db.select().from(businessRegistrations).where(eq(businessRegistrations.keyHash, hashRegistrationKey(key))).limit(1);
  return row ?? null;
}

export async function startRegistration(input: StartRegistrationInput): Promise<StartRegistrationResult> {
  const keyHash = hashRegistrationKey(input.registrationKey);
  const existing = await findRegistration(input.registrationKey);
  if (existing) return { ok: true, created: false, status: statusOf(existing) };

  const passwordError = validatePasswordStrength(input.password);
  if (passwordError) return fail(400, "WEAK_PASSWORD", passwordError);
  const phone = normalizePhone(input.phone);
  if (!isPlausiblePhone(phone)) return fail(400, "INVALID_PHONE", "Enter a valid phone number, for example +237 6XX XX XX XX.");
  const email = input.email ? input.email.trim().toLowerCase() : null;

  const taken = await contactTaken(phone, email);
  if (taken) {
    return fail(
      409,
      "SIGN_IN_REQUIRED",
      taken === "phone"
        ? "You already have an NNACT Pro account with this phone number. Sign in, then add your company."
        : "You already have an NNACT Pro account with this email. Sign in, then add your company.",
    );
  }
  const channel = await pickChannel(email);
  if (!channel) {
    return fail(503, "VERIFICATION_UNAVAILABLE", "We can't send a verification code right now. Please try again later.");
  }

  const passwordHash = await hashPassword(input.password);
  const created = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${keyHash}))`);
    const [raced] = await tx.select().from(businessRegistrations).where(eq(businessRegistrations.keyHash, keyHash)).limit(1);
    if (raced) return { row: raced, created: false };
    const [row] = await tx
      .insert(businessRegistrations)
      .values({
        keyHash,
        businessName: input.businessName.trim(),
        ownerName: input.ownerName.trim(),
        phone,
        email,
        passwordHash,
        businessInfo: input.businessInfo,
        locale: input.locale,
        verificationChannel: channel,
      })
      .returning();
    return { row: row!, created: true };
  });
  if (!created.created) return { ok: true, created: false, status: statusOf(created.row) };
  return { ok: true, created: true, status: { ...statusOf(created.row), ...(await sendCode(created.row)) } };
}

export async function resendRegistrationCode(key: string): Promise<StartRegistrationResult> {
  const registration = await findRegistration(key);
  if (!registration) return fail(404, "REGISTRATION_NOT_FOUND", "We couldn't find this registration. Start again.");
  if (registration.status === "completed") return { ok: true, created: false, status: statusOf(registration) };
  const delivery = await sendCode(registration);
  if (delivery.delivery === "failed") return fail(429, "CODE_NOT_SENT", "Please wait a minute before asking for a new code.");
  return { ok: true, created: false, status: { ...statusOf(registration), ...delivery } };
}

export async function registrationStatus(key: string): Promise<StartRegistrationResult> {
  const registration = await findRegistration(key);
  if (!registration) return fail(404, "REGISTRATION_NOT_FOUND", "We couldn't find this registration. Start again.");
  return { ok: true, created: false, status: statusOf(registration) };
}

async function completedResult(registration: BusinessRegistration, replayWindowMs: number = REPLAY_WINDOW_MS): Promise<CompleteRegistrationResult> {
  if (!registration.orgId || !registration.ownerUserId) return fail(410, "REGISTRATION_GONE", "This company no longer exists.");
  if (!registration.completedAt || Date.now() - registration.completedAt.getTime() > replayWindowMs) {
    return fail(409, "ALREADY_REGISTERED", "This company is already registered. Sign in instead.");
  }
  const [owner] = await db.select().from(users).where(eq(users.id, registration.ownerUserId)).limit(1);
  const [org] = await db.select({ id: orgs.id, publicId: orgs.publicId, name: orgs.name }).from(orgs).where(eq(orgs.id, registration.orgId)).limit(1);
  const [branch] = await db
    .select({ publicId: branches.publicId, name: branches.name })
    .from(branches)
    .where(and(eq(branches.orgId, registration.orgId), eq(branches.isDefault, true)))
    .limit(1);
  if (!owner?.active || !org || !branch) return fail(410, "REGISTRATION_GONE", "This company no longer exists.");
  return {
    ok: true,
    person: { id: owner.id, orgId: owner.orgId, role: owner.role, name: owner.name, email: owner.email, mustChangePassword: owner.mustChangePassword, identityId: owner.identityId },
    org,
    branch,
  };
}

/**
 * Creates the organization (its Main Branch comes from a database trigger),
 * the owner membership for the identity and the onboarding record, and marks
 * the registration completed. Runs inside the caller's transaction.
 */
async function createCompany(
  tx: Queryable,
  registration: BusinessRegistration,
  identity: { id: string; email: string | null; phone: string | null; name: string; passwordHash: string | null; phoneVerifiedAt: Date | null },
): Promise<BusinessRegistration> {
  const info = registration.businessInfo;
  const now = new Date();
  const [org] = await tx
    .insert(orgs)
    .values({
      name: registration.businessName,
      timezone: typeof info.timezone === "string" && info.timezone ? info.timezone : "Africa/Douala",
      publicPhone: identity.phone,
      publicEmail: identity.email,
      publicAddress: typeof info.address === "string" ? info.address : null,
      businessSettings: { currency: "XAF", locale: registration.locale, profile: info },
    })
    .returning({ id: orgs.id });
  const [owner] = await tx
    .insert(users)
    .values({
      orgId: org!.id,
      identityId: identity.id,
      email: identity.email ?? placeholderEmailForPhone(identity.phone ?? ""),
      phone: identity.phone,
      phoneVerifiedAt: identity.phoneVerifiedAt,
      name: identity.name,
      role: "owner",
      passwordHash: identity.passwordHash,
      branchAccess: "all",
      mustChangePassword: false,
    })
    .returning({ id: users.id });
  await tx.insert(organizationOnboarding).values({
    orgId: org!.id,
    steps: { account: { status: "done", at: now.toISOString() } },
    updatedBy: owner!.id,
  });
  const [row] = await tx
    .update(businessRegistrations)
    .set({ status: "completed", orgId: org!.id, ownerUserId: owner!.id, identityId: identity.id, completedAt: now, updatedAt: now })
    .where(eq(businessRegistrations.id, registration.id))
    .returning();
  await recordAudit(
    { orgId: org!.id, actorUserId: owner!.id, action: "org.registered", targetType: "org", targetId: org!.id, details: { registrationId: registration.id, channel: registration.verificationChannel } },
    tx,
  );
  return row!;
}

/**
 * A signed-in person adds a company under their existing identity: same
 * single screen, no second account. The registration key makes it
 * idempotent; only the identity that created it can replay it.
 */
export async function createCompanyForIdentity(
  identityId: string,
  input: { registrationKey: string; businessName: string; businessInfo: Record<string, unknown>; locale: "en" | "fr" },
): Promise<CompleteRegistrationResult> {
  const keyHash = hashRegistrationKey(input.registrationKey);
  const outcome = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${keyHash}))`);
    const [identity] = await tx.select().from(identities).where(eq(identities.id, identityId)).limit(1);
    if (!identity || identity.status !== "active") return fail(403, "IDENTITY_SUSPENDED", "This account cannot create a company.");
    const [existing] = await tx.select().from(businessRegistrations).where(eq(businessRegistrations.keyHash, keyHash)).limit(1);
    if (existing) {
      if (existing.identityId !== identityId) return fail(404, "REGISTRATION_NOT_FOUND", "We couldn't find this registration. Start again.");
      return existing;
    }
    const [registration] = await tx
      .insert(businessRegistrations)
      .values({
        keyHash,
        businessName: input.businessName.trim(),
        ownerName: identity.name,
        phone: identity.phone,
        email: identity.email,
        passwordHash: null,
        businessInfo: input.businessInfo,
        locale: input.locale,
        verificationChannel: "none",
        verifiedAt: new Date(),
        identityId,
      })
      .returning();
    return createCompany(tx, registration!, identity);
  });
  if ("ok" in outcome) return outcome;
  return completedResult(outcome, Number.POSITIVE_INFINITY);
}

/**
 * Verifies the code and creates the company. Safe to call again with the same
 * key: a completed registration answers with the same organization.
 */
export async function completeRegistration(key: string, code: string | undefined): Promise<CompleteRegistrationResult> {
  const registration = await findRegistration(key);
  if (!registration) return fail(404, "REGISTRATION_NOT_FOUND", "We couldn't find this registration. Start again.");
  if (registration.status === "completed") return completedResult(registration);

  const channel = registration.verificationChannel;
  if (channel !== "none" && !registration.verifiedAt) {
    if (!code) return fail(400, "CODE_REQUIRED", "Enter the 6-digit code we sent you.");
    // Serialized per registration: a code is single-use, so concurrent taps
    // must see the first one's verification instead of a consumed code.
    const verification = await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`verify:${registration.keyHash}`}))`);
      const [current] = await tx.select({ verifiedAt: businessRegistrations.verifiedAt }).from(businessRegistrations).where(eq(businessRegistrations.id, registration.id)).limit(1);
      if (current?.verifiedAt) return null;
      const verified = await verifyOtp(target(registration), code, "registration", channel);
      if (!verified.ok) {
        return verified.reason === "too_many_attempts" || verified.reason === "expired"
          ? fail(410, "CODE_EXPIRED", "This code has expired. Ask for a new one.")
          : fail(400, "CODE_INVALID", "That code is not right. Check it and try again.");
      }
      await tx.update(businessRegistrations).set({ verifiedAt: new Date(), updatedAt: new Date() }).where(eq(businessRegistrations.id, registration.id));
      return null;
    });
    if (verification) return verification;
  }

  const outcome = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${registration.keyHash}))`);
    const [current] = await tx.select().from(businessRegistrations).where(eq(businessRegistrations.id, registration.id)).for("update").limit(1);
    if (!current) return { done: false as const, failure: fail(404, "REGISTRATION_NOT_FOUND", "We couldn't find this registration. Start again.") };
    if (current.status === "completed") return { done: true as const, row: current };

    // Lock the contact so two registrations for one phone cannot both finish.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`contact:${current.phone ?? current.email ?? ""}`}))`);
    if (await contactTaken(current.phone, current.email, tx)) {
      return { done: false as const, failure: fail(409, "SIGN_IN_REQUIRED", "You already have an NNACT Pro account with this phone number or email. Sign in, then add your company.") };
    }
    const now = new Date();
    const [identity] = await tx
      .insert(identities)
      .values({
        email: current.email,
        phone: current.phone,
        name: current.ownerName,
        passwordHash: current.passwordHash,
        phoneVerifiedAt: current.verificationChannel === "phone" ? (current.verifiedAt ?? now) : null,
        emailVerifiedAt: current.verificationChannel === "email" ? (current.verifiedAt ?? now) : null,
      })
      .returning();
    const created = await createCompany(tx, current, identity!);
    return { done: true as const, row: created };
  });
  if (!outcome.done) return outcome.failure;
  return completedResult(outcome.row);
}
