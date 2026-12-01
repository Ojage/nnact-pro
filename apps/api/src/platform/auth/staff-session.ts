// Staff sessions. A refresh token always belongs to the real person (their
// production user). Each access token is minted for the environment that
// person chose: production, or the sandbox through their shadow user. The
// environment claims are derived here from the database, never from a client.
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { and, eq } from "drizzle-orm";
import { db, sandboxSettings, users } from "@nnact/db";
import type { EnvironmentKind } from "@nnact/shared";
import { requestIpKey } from "../http/rate-limit.js";
import { setSessionCookie } from "./session-cookie.js";
import { ACCESS_TOKEN_TTL_SECONDS, issueRefreshToken } from "./refresh-tokens.js";
import type { StaffJwtClaims } from "./credentials.types.js";
import type { PublicStaffUser, SandboxIdentity, StaffPerson, StaffSessionPayload } from "./staff-session.types.js";
export type { PublicStaffUser, SandboxIdentity, StaffPerson, StaffSessionPayload } from "./staff-session.types.js";

export const WEB_STAFF_SESSION_SECONDS = 12 * 60 * 60;

/**
 * The person's sandbox identity, when the owner enabled the sandbox, the
 * person may use it, and their shadow user exists. Otherwise null.
 */
export async function sandboxIdentityFor(person: { id: string; orgId: string; role: string }): Promise<SandboxIdentity | null> {
  const [settings] = await db
    .select({ enabled: sandboxSettings.enabled, sandboxOrgId: sandboxSettings.sandboxOrgId })
    .from(sandboxSettings)
    .where(eq(sandboxSettings.orgId, person.orgId))
    .limit(1);
  if (!settings?.enabled || !settings.sandboxOrgId) return null;
  const [home] = await db
    .select({ sandboxAccess: users.sandboxAccess, active: users.active })
    .from(users)
    .where(and(eq(users.id, person.id), eq(users.orgId, person.orgId)))
    .limit(1);
  if (!home?.active || (person.role !== "owner" && !home.sandboxAccess)) return null;
  const [shadow] = await db
    .select({ id: users.id, role: users.role })
    .from(users)
    .where(and(eq(users.orgId, settings.sandboxOrgId), eq(users.productionUserId, person.id), eq(users.active, true)))
    .limit(1);
  if (!shadow) return null;
  // The sandbox membership mirrors the person's production role.
  if (shadow.role !== person.role) {
    await db.update(users).set({ role: person.role as typeof users.$inferInsert.role }).where(eq(users.id, shadow.id));
  }
  return { sandboxOrgId: settings.sandboxOrgId, shadowUserId: shadow.id };
}

export function signStaffAccessToken(
  app: FastifyInstance,
  person: StaffPerson,
  expiresInSeconds: number = ACCESS_TOKEN_TTL_SECONDS,
  sandbox: SandboxIdentity | null = null,
): string {
  const identity = person.identityId ? { identityId: person.identityId } : {};
  const claims: StaffJwtClaims = sandbox
    ? {
        ...identity,
        aud: "staff",
        userId: sandbox.shadowUserId,
        orgId: sandbox.sandboxOrgId,
        role: person.role,
        name: person.name,
        email: person.email,
        mustChangePassword: Boolean(person.mustChangePassword),
        env: "sandbox",
        homeOrgId: person.orgId,
        homeUserId: person.id,
      }
    : {
        ...identity,
        aud: "staff",
        userId: person.id,
        orgId: person.orgId,
        role: person.role,
        name: person.name,
        email: person.email,
        mustChangePassword: Boolean(person.mustChangePassword),
      };
  return app.jwt.sign(claims, { expiresIn: expiresInSeconds });
}

export function publicUser(
  user: StaffPerson,
  environment: EnvironmentKind = "production",
  effectiveOrgId: string = user.orgId,
): PublicStaffUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    orgId: effectiveOrgId,
    homeOrgId: user.orgId,
    mustChangePassword: Boolean(user.mustChangePassword),
    title: user.title ?? null,
    about: user.about ?? null,
    profilePictureUrl: user.profilePictureUrl ?? null,
    environment,
  };
}

/** The environment a person lands in: their saved choice, when it is still available. */
export async function chosenSandbox(person: StaffPerson): Promise<SandboxIdentity | null> {
  const [row] = await db
    .select({ preferred: users.preferredEnvironment })
    .from(users)
    .where(eq(users.id, person.id))
    .limit(1);
  if (row?.preferred !== "sandbox") return null;
  return sandboxIdentityFor(person);
}

/** Signs a person in: an access token for their chosen environment and a refresh token for them. */
export async function staffAuthResponse(
  app: FastifyInstance,
  reply: FastifyReply,
  person: StaffPerson,
  req: FastifyRequest,
  setCookie: boolean,
): Promise<StaffSessionPayload> {
  const sessionSeconds = setCookie ? WEB_STAFF_SESSION_SECONDS : ACCESS_TOKEN_TTL_SECONDS;
  if (person.identityId === undefined) {
    const [row] = await db.select({ identityId: users.identityId }).from(users).where(eq(users.id, person.id)).limit(1);
    person = { ...person, identityId: row?.identityId ?? null };
  }
  const sandbox = await chosenSandbox(person);
  const accessToken = signStaffAccessToken(app, person, sessionSeconds, sandbox);
  const refresh = await issueRefreshToken({
    subjectType: "staff",
    subjectId: person.id,
    userAgent: req.headers["user-agent"] ?? null,
    ipAddress: requestIpKey(req),
  });
  if (setCookie) setSessionCookie(reply, accessToken);
  const environment: EnvironmentKind = sandbox ? "sandbox" : "production";
  return {
    identityId: person.identityId ?? null,
    token: accessToken,
    accessToken,
    refreshToken: refresh.token,
    expiresIn: sessionSeconds,
    user: publicUser(person, environment, sandbox?.sandboxOrgId ?? person.orgId),
    orgId: sandbox?.sandboxOrgId ?? person.orgId,
    homeOrgId: person.orgId,
    mustChangePassword: Boolean(person.mustChangePassword),
    environment,
  };
}
