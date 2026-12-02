// ONB-02: staff invitations by phone or email.
//
// An invitation belongs to one organization; it is found only by the hash of
// its random token, never by an organization id a client sends. Accepting it
// creates the person in that organization with the role and branch access
// the owner chose, in one transaction, exactly once.
import { createHash, randomBytes } from "node:crypto";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { branchMemberships, branches, db, identities, orgs, staffInvitations, users } from "@nnact/db";
import type { StaffInvitation } from "@nnact/db";
import {
  INVITATION_TTL_DAYS,
  invitationState,
  isPlausiblePhone,
  maskEmail,
  maskPhone,
  normalizePhone,
  placeholderEmailForPhone,
  validatePasswordStrength,
} from "@nnact/shared";
import type { InvitationDTO } from "@nnact/shared";
import { hashPassword, verifyPassword } from "../../../platform/auth/credentials.js";
import { identityByContact } from "../../../platform/auth/identity.js";
import { recordAudit } from "../../../platform/audit/audit-log.js";
import { externalEffectsBlocked, orgEnvironment } from "../../../platform/environment/environment.js";
import { sendEmail, sendSms } from "../../communications/index.js";
import { invitationEmail, invitationSms } from "../domain/invitation-messages.js";
import type {
  AcceptInvitationInput,
  AcceptInvitationResult,
  CreateInvitationInput,
  CreateInvitationResult,
  InvitationFailure,
  InviteActor,
  PreviewInvitationResult,
} from "./invitations.types.js";
export type { AcceptInvitationInput, CreateInvitationInput, InviteActor } from "./invitations.types.js";

export function hashInvitationToken(token: string): string {
  return createHash("sha256").update(`invitation:${token}`).digest("hex");
}

function fail(code: InvitationFailure["code"], errorCode: string, error: string): InvitationFailure {
  return { ok: false, code, error, errorCode };
}

function newToken(): { token: string; tokenHash: string } {
  const token = randomBytes(32).toString("base64url");
  return { token, tokenHash: hashInvitationToken(token) };
}

function expiry(now = new Date()): Date {
  return new Date(now.getTime() + INVITATION_TTL_DAYS * 24 * 60 * 60 * 1000);
}

export function acceptUrlFor(token: string): string {
  const base = (process.env.WEB_APP_URL ?? process.env.PUBLIC_WEB_URL ?? "http://localhost:3000").replace(/\/$/, "");
  // The token travels in the fragment, which browsers never send to servers or logs.
  return `${base}/join#token=${token}`;
}

async function publicBranchIds(orgId: string, internalIds: string[]): Promise<string[]> {
  if (!internalIds.length) return [];
  const rows = await db.select({ publicId: branches.publicId }).from(branches).where(and(eq(branches.orgId, orgId), inArray(branches.id, internalIds)));
  return rows.map((row) => row.publicId);
}

async function toDto(row: StaffInvitation): Promise<InvitationDTO> {
  return {
    id: row.id,
    name: row.name,
    role: row.role === "agent" ? "technician" : row.role,
    channel: row.channel,
    contact: row.channel === "email" && row.email ? maskEmail(row.email) : maskPhone(row.phone ?? ""),
    branchAccess: row.branchAccess,
    branchIds: await publicBranchIds(row.orgId, row.branchIds),
    state: invitationState(row.status, row.expiresAt),
    expiresAt: row.expiresAt.toISOString(),
    sendCount: row.sendCount,
    lastSentAt: row.lastSentAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
    acceptedAt: row.acceptedAt?.toISOString() ?? null,
  };
}

async function deliver(row: StaffInvitation, token: string, locale: "en" | "fr"): Promise<"sms" | "email" | "manual" | "simulated"> {
  const [org] = await db.select({ name: orgs.name }).from(orgs).where(eq(orgs.id, row.orgId)).limit(1);
  const url = acceptUrlFor(token);
  const kind = row.channel === "email" ? "email" : "sms";
  if (await externalEffectsBlocked({ kind, summary: `Invitation to ${row.role}` }, row.orgId)) return "simulated";
  try {
    if (row.channel === "email" && row.email) {
      const message = invitationEmail({ orgName: org?.name ?? "NNACT Pro", role: row.role, url, locale });
      const sent = await sendEmail({ to: row.email, subject: message.subject, text: message.text });
      return sent ? "email" : "manual";
    }
    if (row.phone) {
      await sendSms(row.phone, invitationSms({ orgName: org?.name ?? "NNACT Pro", role: row.role, url, locale }));
      return "sms";
    }
  } catch {
    return "manual";
  }
  return "manual";
}

/** Whether this phone or email already belongs to an active member of the organization. */
async function alreadyMember(orgId: string, phone: string | null, email: string | null): Promise<boolean> {
  const identity = await identityByContact({ email: email ?? undefined, phone: phone ?? undefined });
  const contact = sql`(${phone ? sql`${users.phone} = ${phone}` : sql`false`} OR ${email ? sql`lower(${users.email}) = ${email}` : sql`false`}${identity ? sql` OR ${users.identityId} = ${identity.id}` : sql``})`;
  const [row] = await db.select({ id: users.id }).from(users).where(and(eq(users.orgId, orgId), eq(users.active, true), contact)).limit(1);
  return Boolean(row);
}

export async function createInvitation(actor: InviteActor, input: CreateInvitationInput): Promise<CreateInvitationResult> {
  const email = input.email ? input.email.trim().toLowerCase() : null;
  const phone = input.phone ? normalizePhone(input.phone) : null;
  if (!email && !phone) return fail(400, "CONTACT_REQUIRED", "Enter a phone number or an email.");
  if (phone && !isPlausiblePhone(phone)) return fail(400, "INVALID_PHONE", "Enter a valid phone number.");
  if (input.branchAccess === "specific" && !input.branchIds.length) {
    return fail(400, "BRANCH_REQUIRED", "Choose at least one branch, or give access to all branches.");
  }
  if (await alreadyMember(actor.orgId, phone, email)) return fail(409, "ALREADY_MEMBER", "This person is already a member of your organization.");

  let branchRows: Array<{ id: string; publicId: string }> = [];
  if (input.branchAccess === "specific") {
    const wanted = Array.from(new Set(input.branchIds));
    branchRows = await db
      .select({ id: branches.id, publicId: branches.publicId })
      .from(branches)
      .where(and(eq(branches.orgId, actor.orgId), inArray(branches.publicId, wanted)));
    if (branchRows.length !== wanted.length) return fail(400, "UNKNOWN_BRANCH", "One of the branches does not exist in your organization.");
  }

  const { token, tokenHash } = newToken();
  const created = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`${actor.orgId}:invite:${email ?? ""}:${phone ?? ""}`}))`);
    // An expired pending invitation for the same contact makes way for the new one.
    await tx
      .update(staffInvitations)
      .set({ status: "revoked", revokedAt: new Date(), updatedAt: new Date() })
      .where(and(
        eq(staffInvitations.orgId, actor.orgId),
        eq(staffInvitations.status, "pending"),
        sql`${staffInvitations.expiresAt} <= now()`,
        sql`(${email ? sql`lower(${staffInvitations.email}) = ${email}` : sql`false`} OR ${phone ? sql`${staffInvitations.phone} = ${phone}` : sql`false`})`,
      ));
    const [pending] = await tx
      .select({ id: staffInvitations.id })
      .from(staffInvitations)
      .where(and(
        eq(staffInvitations.orgId, actor.orgId),
        eq(staffInvitations.status, "pending"),
        sql`(${email ? sql`lower(${staffInvitations.email}) = ${email}` : sql`false`} OR ${phone ? sql`${staffInvitations.phone} = ${phone}` : sql`false`})`,
      ))
      .limit(1);
    if (pending) return null;
    const [row] = await tx
      .insert(staffInvitations)
      .values({
        orgId: actor.orgId,
        name: input.name?.trim() || null,
        role: input.role,
        channel: phone ? "phone" : "email",
        email,
        phone,
        branchAccess: input.branchAccess,
        branchIds: branchRows.map((branch) => branch.id),
        tokenHash,
        expiresAt: expiry(),
        invitedBy: actor.userId,
      })
      .returning();
    await recordAudit(
      { orgId: actor.orgId, actorUserId: actor.userId, action: "invitation.created", targetType: "invitation", targetId: row!.id, details: { role: input.role, branchAccess: input.branchAccess, branches: branchRows.map((branch) => branch.publicId) } },
      tx,
    );
    return row!;
  });
  if (!created) return fail(409, "INVITATION_PENDING", "This person already has a pending invitation. Resend it instead.");
  const delivery = await deliver(created, token, input.locale);
  return { ok: true, invitation: await toDto(created), acceptUrl: acceptUrlFor(token), delivery };
}

export async function listInvitations(orgId: string): Promise<InvitationDTO[]> {
  const rows = await db.select().from(staffInvitations).where(eq(staffInvitations.orgId, orgId)).orderBy(desc(staffInvitations.createdAt)).limit(500);
  return Promise.all(rows.map(toDto));
}

export async function resendInvitation(actor: InviteActor, id: string, locale: "en" | "fr"): Promise<CreateInvitationResult> {
  const { token, tokenHash } = newToken();
  const [row] = await db
    .update(staffInvitations)
    .set({ tokenHash, expiresAt: expiry(), sendCount: sql`${staffInvitations.sendCount} + 1`, lastSentAt: new Date(), updatedAt: new Date() })
    .where(and(eq(staffInvitations.id, id), eq(staffInvitations.orgId, actor.orgId), eq(staffInvitations.status, "pending")))
    .returning();
  if (!row) return fail(404, "INVITATION_NOT_FOUND", "This invitation is not pending any more.");
  await recordAudit({ orgId: actor.orgId, actorUserId: actor.userId, action: "invitation.resent", targetType: "invitation", targetId: id });
  const delivery = await deliver(row, token, locale);
  return { ok: true, invitation: await toDto(row), acceptUrl: acceptUrlFor(token), delivery };
}

export async function revokeInvitation(actor: InviteActor, id: string): Promise<{ ok: true } | InvitationFailure> {
  const [row] = await db
    .update(staffInvitations)
    .set({ status: "revoked", revokedAt: new Date(), revokedBy: actor.userId, updatedAt: new Date() })
    .where(and(eq(staffInvitations.id, id), eq(staffInvitations.orgId, actor.orgId), eq(staffInvitations.status, "pending")))
    .returning({ id: staffInvitations.id });
  if (!row) return fail(404, "INVITATION_NOT_FOUND", "This invitation is not pending any more.");
  await recordAudit({ orgId: actor.orgId, actorUserId: actor.userId, action: "invitation.revoked", targetType: "invitation", targetId: id });
  return { ok: true };
}

async function usableInvitation(token: string): Promise<StaffInvitation | InvitationFailure> {
  const [row] = await db.select().from(staffInvitations).where(eq(staffInvitations.tokenHash, hashInvitationToken(token))).limit(1);
  if (!row) return fail(404, "INVITATION_NOT_FOUND", "This invitation link is not valid. Ask for a new one.");
  const state = invitationState(row.status, row.expiresAt);
  if (state === "accepted") return fail(409, "INVITATION_ACCEPTED", "This invitation was already accepted. Sign in instead.");
  if (state === "revoked") return fail(410, "INVITATION_REVOKED", "This invitation was withdrawn. Ask for a new one.");
  if (state === "expired") return fail(410, "INVITATION_EXPIRED", "This invitation has expired. Ask for a new one.");
  return row;
}

export async function previewInvitation(token: string): Promise<PreviewInvitationResult> {
  const row = await usableInvitation(token);
  if ("ok" in row) return row;
  const [org] = await db.select({ name: orgs.name }).from(orgs).where(eq(orgs.id, row.orgId)).limit(1);
  const names = row.branchIds.length
    ? await db.select({ name: branches.name }).from(branches).where(and(eq(branches.orgId, row.orgId), inArray(branches.id, row.branchIds)))
    : [];
  return {
    ok: true,
    orgName: org?.name ?? "",
    role: row.role === "agent" ? "technician" : row.role,
    name: row.name,
    channel: row.channel,
    contact: row.channel === "email" && row.email ? maskEmail(row.email) : maskPhone(row.phone ?? ""),
    branchNames: names.map((branch) => branch.name),
    expiresAt: row.expiresAt.toISOString(),
    environment: await orgEnvironment(row.orgId),
    existingAccount: Boolean(await identityByContact({ email: row.email ?? undefined, phone: row.phone ?? undefined })),
  };
}

/**
 * Accepts an invitation. A person who already has an NNACT Pro identity for
 * this phone or email proves it with their password and gains a membership;
 * anyone else gets a new identity with the password they choose.
 */
export async function acceptInvitation(input: AcceptInvitationInput): Promise<AcceptInvitationResult> {
  const tokenHash = hashInvitationToken(input.token);
  const [peek] = await db.select().from(staffInvitations).where(eq(staffInvitations.tokenHash, tokenHash)).limit(1);
  const existing = peek ? await identityByContact({ email: peek.email ?? undefined, phone: peek.phone ?? undefined }) : null;
  if (existing) {
    if (!existing.passwordHash || !(await verifyPassword(input.password, existing.passwordHash))) {
      return fail(403, "WRONG_PASSWORD", "You already have an NNACT Pro account. Enter its password to join.");
    }
    if (existing.status !== "active") return fail(403, "IDENTITY_SUSPENDED", "This account is suspended.");
  } else {
    const passwordError = validatePasswordStrength(input.password);
    if (passwordError) return fail(400, "WEAK_PASSWORD", passwordError);
  }
  const newPasswordHash = existing ? null : await hashPassword(input.password);

  return db.transaction(async (tx) => {
    const [row] = await tx.select().from(staffInvitations).where(eq(staffInvitations.tokenHash, tokenHash)).for("update").limit(1);
    if (!row) return fail(404, "INVITATION_NOT_FOUND", "This invitation link is not valid. Ask for a new one.");
    const state = invitationState(row.status, row.expiresAt);
    if (state === "accepted") return fail(409, "INVITATION_ACCEPTED", "This invitation was already accepted. Sign in instead.");
    if (state !== "pending") return fail(410, state === "revoked" ? "INVITATION_REVOKED" : "INVITATION_EXPIRED", "This invitation can no longer be used. Ask for a new one.");
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`contact:${row.phone ?? row.email ?? ""}`}))`);

    let identity = existing ? (await tx.select().from(identities).where(eq(identities.id, existing.id)).limit(1))[0] : undefined;
    if (!identity) {
      const email = row.email ?? (input.email ? input.email.trim().toLowerCase() : null);
      if (await identityByContact({ email: email ?? undefined, phone: row.phone ?? undefined }, tx)) {
        return fail(409, "SIGN_IN_REQUIRED", "This phone number or email already has an account. Open the link again and enter that account's password.");
      }
      [identity] = await tx
        .insert(identities)
        .values({ email, phone: row.phone, name: input.name?.trim() || row.name || "Team member", passwordHash: newPasswordHash })
        .returning();
    }
    const person = identity!;

    const [member] = await tx.select().from(users).where(and(eq(users.orgId, row.orgId), eq(users.identityId, person.id))).limit(1);
    if (member?.active) return fail(409, "ALREADY_MEMBER", "You are already a member of this organization. Sign in instead.");

    // Branches deleted since the invitation are dropped, never granted.
    const live = row.branchIds.length
      ? await tx.select({ id: branches.id }).from(branches).where(and(eq(branches.orgId, row.orgId), inArray(branches.id, row.branchIds)))
      : [];
    const role = row.role === "agent" ? "technician" : row.role;
    const membershipValues = {
      email: person.email ?? placeholderEmailForPhone(person.phone ?? ""),
      phone: person.phone,
      name: person.name,
      role,
      passwordHash: person.passwordHash,
      branchAccess: row.branchAccess,
      mustChangePassword: false,
      active: true,
    };
    const [user] = member
      ? await tx.update(users).set(membershipValues).where(eq(users.id, member.id)).returning()
      : await tx.insert(users).values({ ...membershipValues, orgId: row.orgId, identityId: person.id }).returning();
    await tx.delete(branchMemberships).where(eq(branchMemberships.userId, user!.id));
    if (row.branchAccess === "specific" && live.length) {
      await tx.insert(branchMemberships).values(live.map((branch) => ({ userId: user!.id, branchId: branch.id })));
    }
    await tx
      .update(staffInvitations)
      .set({ status: "accepted", acceptedAt: new Date(), acceptedUserId: user!.id, updatedAt: new Date() })
      .where(eq(staffInvitations.id, row.id));
    await recordAudit(
      { orgId: row.orgId, actorUserId: user!.id, action: "invitation.accepted", targetType: "invitation", targetId: row.id, details: { role, branchAccess: row.branchAccess, existingIdentity: Boolean(existing) } },
      tx,
    );
    return {
      ok: true as const,
      person: { id: user!.id, orgId: user!.orgId, role: user!.role, name: user!.name, email: user!.email, mustChangePassword: false, identityId: person.id },
    };
  });
}
