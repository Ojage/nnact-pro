// Environment context: production or the persistent sandbox
// (docs/adr/0061-environments-as-linked-organizations.md).
//
// The environment of a request comes from the verified session, and the
// environment of an organization from its row. Every external side effect
// (SMS, email, push, WhatsApp, webhooks, payments, publishing, campaigns)
// asks `externalEffectsBlocked()` first: in the sandbox it is simulated, never
// sent.
import { AsyncLocalStorage } from "node:async_hooks";
import { eq } from "drizzle-orm";
import { auditEvents, db, orgs } from "@nnact/db";
import type { EnvironmentKind } from "@nnact/shared";
import type { EnvironmentContext, SimulatedEffect } from "./environment.types.js";
export type { EnvironmentContext, SimulatedEffect } from "./environment.types.js";

const storage = new AsyncLocalStorage<EnvironmentContext>();
const CACHE_MS = 30_000;
const cache = new Map<string, { environment: EnvironmentKind; at: number }>();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Enters an environment for the rest of the current async flow (one request). */
export function enterEnvironment(context: EnvironmentContext): void {
  storage.enterWith(context);
}

export function runInEnvironment<T>(context: EnvironmentContext, fn: () => T): T {
  return storage.run(context, fn);
}

export function currentEnvironment(): EnvironmentKind {
  return storage.getStore()?.environment ?? "production";
}

/** The environment an organization belongs to. Unknown or non-uuid ids are production. */
export async function orgEnvironment(orgId: string): Promise<EnvironmentKind> {
  if (!UUID.test(orgId)) return "production";
  const hit = cache.get(orgId);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.environment;
  const [row] = await db.select({ environment: orgs.environment }).from(orgs).where(eq(orgs.id, orgId)).limit(1);
  const environment: EnvironmentKind = row?.environment === "sandbox" ? "sandbox" : "production";
  cache.set(orgId, { environment, at: Date.now() });
  return environment;
}

export async function isSandboxOrg(orgId: string): Promise<boolean> {
  return (await orgEnvironment(orgId)) === "sandbox";
}

/** Forgets cached environments, after a sandbox is created or reset. */
export function forgetOrgEnvironment(orgId?: string): void {
  if (orgId) cache.delete(orgId);
  else cache.clear();
}

const simulated: SimulatedEffect[] = [];

/** The last simulated effects of this process, newest last. For tests and the sandbox activity view. */
export function recentSimulatedEffects(): readonly SimulatedEffect[] {
  return simulated;
}

/**
 * True when the current flow (or the given organization) is in the sandbox,
 * in which case the caller must not perform the external effect. The effect
 * is recorded as simulated instead.
 */
export async function externalEffectsBlocked(effect: SimulatedEffect, orgId?: string | null): Promise<boolean> {
  const sandbox = currentEnvironment() === "sandbox" || (orgId ? await isSandboxOrg(orgId) : false);
  if (!sandbox) return false;
  simulated.push(effect);
  if (simulated.length > 200) simulated.shift();
  // Kept as sandbox activity for the owner to review. Best effort: a failed
  // record never turns a simulated effect into a real one.
  const target = orgId ?? storage.getStore()?.orgId ?? null;
  if (target && UUID.test(target)) {
    await db
      .insert(auditEvents)
      .values({ orgId: target, action: "sandbox.simulated_effect", targetType: effect.kind, details: { summary: effect.summary.slice(0, 200) } })
      .catch(() => undefined);
  }
  return true;
}
