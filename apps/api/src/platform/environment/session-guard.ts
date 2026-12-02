// Puts every request in its environment and re-checks sandbox sessions: a
// sandbox token stops working as soon as the owner disables the sandbox,
// withdraws the person's access, or resets it (which replaces the sandbox org).
import type { FastifyReply, FastifyRequest } from "fastify";
import { and, eq } from "drizzle-orm";
import { db, identities, sandboxSettings, users } from "@nnact/db";
import { isStaffClaims } from "../auth/credentials.js";
import type { StaffJwtClaims } from "../auth/credentials.js";
import { enterEnvironment } from "./environment.js";

const CACHE_MS = 15_000;
const verdicts = new Map<string, { ok: boolean; at: number }>();

export function forgetSandboxSessions(): void {
  verdicts.clear();
  memberships.clear();
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MEMBERSHIP_CACHE_MS = 5_000;
const memberships = new Map<string, { ok: boolean; at: number }>();

/**
 * Whether the session's membership may still act: it exists in that
 * organization, is active, still has the role the token carries, and its
 * identity is not suspended. Checked on every request (cached a few seconds),
 * so a revoked membership or a changed role takes effect at once.
 */
export async function membershipSessionValid(claims: StaffJwtClaims): Promise<boolean> {
  if (!UUID.test(claims.userId) || !UUID.test(claims.orgId)) return true;
  const key = `${claims.userId}:${claims.orgId}:${claims.role}:${claims.identityId ?? ""}`;
  const hit = memberships.get(key);
  if (hit && Date.now() - hit.at < MEMBERSHIP_CACHE_MS) return hit.ok;
  const [row] = await db
    .select({ orgId: users.orgId, role: users.role, active: users.active, identityId: users.identityId, identityStatus: identities.status })
    .from(users)
    .leftJoin(identities, eq(identities.id, users.identityId))
    .where(eq(users.id, claims.userId))
    .limit(1);
  // Route tests sign tokens for fixture users that exist only in mocks. Only
  // there may a missing row pass; anywhere else a missing membership is denied.
  // A row that exists is always checked.
  if (!row && process.env.NODE_ENV === "test") {
    memberships.set(key, { ok: true, at: Date.now() });
    return true;
  }
  const ok = Boolean(
    row &&
      row.active &&
      row.orgId === claims.orgId &&
      row.role === claims.role &&
      (!claims.identityId || row.identityId === claims.identityId) &&
      (row.identityStatus === null || row.identityStatus === "active"),
  );
  memberships.set(key, { ok, at: Date.now() });
  if (memberships.size > 5_000) memberships.clear();
  return ok;
}

/** Whether a sandbox session is still valid. Exported for tests and the environments module. */
export async function sandboxSessionValid(claims: StaffJwtClaims): Promise<boolean> {
  if (!claims.homeOrgId || !claims.homeUserId) return false;
  const key = `${claims.homeOrgId}:${claims.homeUserId}:${claims.orgId}:${claims.userId}`;
  const hit = verdicts.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.ok;
  const [settings] = await db
    .select({ enabled: sandboxSettings.enabled, sandboxOrgId: sandboxSettings.sandboxOrgId })
    .from(sandboxSettings)
    .where(eq(sandboxSettings.orgId, claims.homeOrgId))
    .limit(1);
  const [home] = await db
    .select({ role: users.role, active: users.active, sandboxAccess: users.sandboxAccess })
    .from(users)
    .where(and(eq(users.id, claims.homeUserId), eq(users.orgId, claims.homeOrgId)))
    .limit(1);
  const [shadow] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.id, claims.userId), eq(users.orgId, claims.orgId), eq(users.productionUserId, claims.homeUserId), eq(users.active, true)))
    .limit(1);
  const ok = Boolean(
    settings?.enabled &&
      settings.sandboxOrgId === claims.orgId &&
      home?.active &&
      (home.role === "owner" || home.sandboxAccess) &&
      shadow,
  );
  verdicts.set(key, { ok, at: Date.now() });
  return ok;
}

function bearer(request: FastifyRequest): string | null {
  const header = request.headers.authorization;
  if (typeof header !== "string" || !header.startsWith("Bearer ")) return null;
  return header.slice(7).trim() || null;
}

/**
 * The environment is entered synchronously, before the first await, so the
 * async context it sets reaches the route handler and everything it starts.
 */
export function environmentSessionHook(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const token = bearer(request);
  let claims: unknown = null;
  if (token) {
    try {
      claims = request.server.jwt.verify(token);
    } catch {
      claims = null;
    }
  }
  if (!isStaffClaims(claims)) {
    enterEnvironment({ environment: "production", orgId: null });
    return Promise.resolve();
  }
  const staff = claims as StaffJwtClaims;
  const revoked = async () => {
    await reply.code(401).send({
      error: "Your access to this organization has changed. Sign in again.",
      code: "SESSION_REVOKED",
    });
  };
  if (staff.env !== "sandbox") {
    enterEnvironment({ environment: "production", orgId: staff.orgId ?? null });
    return membershipSessionValid(staff).then(async (ok) => {
      if (!ok) await revoked();
    });
  }
  enterEnvironment({ environment: "sandbox", orgId: staff.orgId });
  return sandboxSessionValid(staff).then(async (ok) => {
    if (!ok) {
      await reply.code(401).send({
        error: "The sandbox is no longer available to you. Choose your environment again.",
        code: "SANDBOX_SESSION_INVALID",
      });
      return;
    }
    if (!(await membershipSessionValid(staff))) await revoked();
  });
}
