// Personal identities and their organization memberships
// (docs/adr/0064-identity-and-membership.md). Sign-in authenticates the
// identity; a session then works in exactly one membership (a users row).
import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { db, identities, orgs, users } from "@nnact/db";
import { isPlaceholderEmail } from "@nnact/shared";
import type { IdentityRow, IdentityWriter, LoginLookup, MembershipSummary } from "./identity.types.js";
import type { StaffPerson } from "./staff-session.types.js";
import type { StaffJwtClaims } from "./credentials.types.js";
export type { IdentityRow, LoginLookup, MembershipSummary } from "./identity.types.js";

export async function identityByContact(lookup: LoginLookup, writer: IdentityWriter = db): Promise<IdentityRow | null> {
  if (lookup.email) {
    const [row] = await writer.select().from(identities).where(sql`lower(${identities.email}) = ${lookup.email.toLowerCase()}`).limit(1);
    if (row) return row;
  }
  if (lookup.phone) {
    const [row] = await writer.select().from(identities).where(eq(identities.phone, lookup.phone)).limit(1);
    if (row) return row;
  }
  return null;
}

/**
 * Links a membership created by an older code path (no identity yet) to an
 * identity, creating the identity from the row's credentials. Returns null
 * when its email or phone already belongs to someone else.
 */
export async function ensureIdentityForMembership(userId: string, writer: IdentityWriter = db): Promise<string | null> {
  const [row] = await writer.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!row || row.role === "agent" || row.productionUserId) return row?.identityId ?? null;
  if (row.identityId) return row.identityId;
  const email = row.email && !isPlaceholderEmail(row.email) ? row.email.toLowerCase() : null;
  if (await identityByContact({ email: email ?? undefined, phone: row.phone ?? undefined }, writer)) return null;
  const [created] = await writer
    .insert(identities)
    .values({ email, phone: row.phone, name: row.name, passwordHash: row.passwordHash, phoneVerifiedAt: row.phoneVerifiedAt })
    .returning({ id: identities.id });
  await writer.update(users).set({ identityId: created!.id }).where(eq(users.id, row.id));
  return created!.id;
}

/** The identity behind a login, upgrading a legacy account on first use. */
export async function identityForLogin(lookup: LoginLookup): Promise<IdentityRow | null> {
  const found = await identityByContact(lookup);
  if (found) return found;
  const condition = lookup.email ? eq(users.email, lookup.email.toLowerCase()) : lookup.phone ? eq(users.phone, lookup.phone) : null;
  if (!condition) return null;
  const [legacy] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(condition, eq(users.active, true), isNull(users.identityId), isNull(users.productionUserId)))
    .orderBy(asc(users.createdAt))
    .limit(1);
  if (!legacy) return null;
  const identityId = await db.transaction((tx) => ensureIdentityForMembership(legacy.id, tx));
  if (!identityId) return null;
  const [row] = await db.select().from(identities).where(eq(identities.id, identityId)).limit(1);
  return row ?? null;
}

/** Active production memberships of an identity, for sign-in and the organization switcher. */
export async function membershipsOf(identityId: string): Promise<MembershipSummary[]> {
  const rows = await db
    .select({ membershipId: users.id, role: users.role, orgId: orgs.id, orgName: orgs.name, orgPublicId: orgs.publicId })
    .from(users)
    .innerJoin(orgs, eq(orgs.id, users.orgId))
    .where(and(eq(users.identityId, identityId), eq(users.active, true), eq(orgs.environment, "production"), sql`${users.role} <> 'agent'`))
    .orderBy(asc(orgs.name));
  return rows.map((row) => ({ membershipId: row.membershipId, role: row.role, org: { id: row.orgId, name: row.orgName, publicId: row.orgPublicId } }));
}

/** The session subject for one membership, or null when it may not be used. */
export async function personForMembership(identityId: string, membershipId: string): Promise<StaffPerson | null> {
  const [row] = await db
    .select({ user: users, identityStatus: identities.status, environment: orgs.environment })
    .from(users)
    .innerJoin(identities, eq(identities.id, users.identityId))
    .innerJoin(orgs, eq(orgs.id, users.orgId))
    .where(and(eq(users.id, membershipId), eq(users.identityId, identityId)))
    .limit(1);
  if (!row || !row.user.active || row.identityStatus !== "active" || row.environment !== "production" || row.user.role === "agent") return null;
  return {
    id: row.user.id,
    orgId: row.user.orgId,
    role: row.user.role,
    name: row.user.name,
    email: row.user.email,
    mustChangePassword: row.user.mustChangePassword,
    identityId,
  };
}

/** Sets a person's password everywhere it is read. */
export async function setIdentityPassword(identityId: string, passwordHash: string, writer: IdentityWriter = db): Promise<void> {
  await writer.update(identities).set({ passwordHash, updatedAt: new Date() }).where(eq(identities.id, identityId));
  await writer.update(users).set({ passwordHash, mustChangePassword: false }).where(eq(users.identityId, identityId));
}

/** The identity behind a staff session (the person's home membership in the sandbox). */
export async function identityIdForClaims(claims: StaffJwtClaims): Promise<string | null> {
  const membershipId = claims.env === "sandbox" && claims.homeUserId ? claims.homeUserId : claims.userId;
  if (!/^[0-9a-f-]{36}$/i.test(membershipId)) return null;
  const [row] = await db.select({ identityId: users.identityId, active: users.active }).from(users).where(eq(users.id, membershipId)).limit(1);
  if (!row?.active) return null;
  return row.identityId ?? (await db.transaction((tx) => ensureIdentityForMembership(membershipId, tx)));
}
