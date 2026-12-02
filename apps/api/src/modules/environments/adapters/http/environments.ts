// Environment routes. Everyone chooses their own environment; owners manage
// the sandbox. The person is always resolved from the verified session to
// their production membership, whichever environment the session is in.
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db, users } from "@nnact/db";
import { verifiedClaims } from "../../../../platform/auth/authorization.js";
import type { StaffJwtClaims } from "../../../../platform/auth/credentials.js";
import { sandboxIdentityFor, staffAuthResponse } from "../../../../platform/auth/staff-session.js";
import {
  chooseEnvironment,
  disableSandbox,
  enableSandbox,
  resetSandbox,
  sandboxActivity,
  sandboxStatus,
  setSandboxAccess,
} from "../../application/sandbox.js";
import type { EnvironmentActor, EnvironmentChoiceDTO } from "../../application/sandbox.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function actorOf(req: FastifyRequest, reply: FastifyReply): Promise<{ actor: EnvironmentActor; sandbox: boolean } | null> {
  const claims = (await verifiedClaims(req, reply)) as StaffJwtClaims | null;
  if (!claims || reply.sent) return null;
  const sandbox = claims.env === "sandbox";
  const userId = sandbox && claims.homeUserId ? claims.homeUserId : claims.userId;
  const orgId = sandbox && claims.homeOrgId ? claims.homeOrgId : claims.orgId;
  if (!UUID.test(userId) || !UUID.test(orgId)) {
    await reply.code(401).send({ error: "sign in to choose an environment" });
    return null;
  }
  return { actor: { orgId, userId, role: claims.role }, sandbox };
}

async function ownerOf(req: FastifyRequest, reply: FastifyReply): Promise<EnvironmentActor | null> {
  const resolved = await actorOf(req, reply);
  if (!resolved) return null;
  if (resolved.actor.role !== "owner") {
    await reply.code(403).send({ error: "Only owners manage the sandbox." });
    return null;
  }
  return resolved.actor;
}

export async function environmentRoutes(app: FastifyInstance) {
  app.get("/environments/me", async (req, reply) => {
    const resolved = await actorOf(req, reply);
    if (!resolved) return;
    const [row] = await db.select({ preferred: users.preferredEnvironment }).from(users).where(eq(users.id, resolved.actor.userId)).limit(1);
    const body: EnvironmentChoiceDTO = {
      current: resolved.sandbox ? "sandbox" : "production",
      preferred: row?.preferred === "sandbox" ? "sandbox" : "production",
      sandboxAvailable: Boolean(await sandboxIdentityFor({ id: resolved.actor.userId, orgId: resolved.actor.orgId, role: resolved.actor.role })),
    };
    reply.header("cache-control", "no-store");
    return body;
  });

  app.post("/environments/select", async (req, reply) => {
    const resolved = await actorOf(req, reply);
    if (!resolved) return;
    const parsed = z.object({ environment: z.enum(["production", "sandbox"]) }).strict().safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: "choose production or sandbox" });
    const result = await chooseEnvironment(resolved.actor, parsed.data.environment);
    if (!result.ok) return reply.code(result.code).send({ error: result.error, code: result.errorCode });
    const [person] = await db.select().from(users).where(eq(users.id, resolved.actor.userId)).limit(1);
    if (!person) return reply.code(401).send({ error: "sign in again" });
    reply.header("cache-control", "no-store");
    return staffAuthResponse(
      app,
      reply,
      { id: person.id, orgId: person.orgId, role: person.role, name: person.name, email: person.email, mustChangePassword: person.mustChangePassword, identityId: person.identityId },
      req,
      true,
    );
  });

  app.get("/environments/sandbox", async (req, reply) => {
    const owner = await ownerOf(req, reply);
    if (!owner) return;
    reply.header("cache-control", "no-store");
    return sandboxStatus(owner.orgId);
  });

  app.post("/environments/sandbox/enable", async (req, reply) => {
    const owner = await ownerOf(req, reply);
    if (!owner) return;
    return enableSandbox(owner);
  });

  app.post("/environments/sandbox/disable", async (req, reply) => {
    const owner = await ownerOf(req, reply);
    if (!owner) return;
    return disableSandbox(owner);
  });

  app.post("/environments/sandbox/reset", async (req, reply) => {
    const owner = await ownerOf(req, reply);
    if (!owner) return;
    const parsed = z.object({ sampleData: z.boolean().default(true) }).strict().safeParse(req.body ?? {});
    if (!parsed.success) return reply.code(400).send({ error: "invalid reset options" });
    const result = await resetSandbox(owner, parsed.data.sampleData);
    if (!result.ok) return reply.code(result.code).send({ error: result.error, code: result.errorCode });
    return result.status;
  });

  app.put("/environments/sandbox/access/:userId", async (req, reply) => {
    const owner = await ownerOf(req, reply);
    if (!owner) return;
    const { userId } = req.params as { userId: string };
    if (!UUID.test(userId)) return reply.code(404).send({ error: "member not found" });
    const parsed = z.object({ allowed: z.boolean() }).strict().safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: "allowed must be true or false" });
    const result = await setSandboxAccess(owner, userId, parsed.data.allowed);
    if (!result.ok) return reply.code(result.code).send({ error: result.error, code: result.errorCode });
    return result.status;
  });

  app.get("/environments/sandbox/activity", async (req, reply) => {
    const owner = await ownerOf(req, reply);
    if (!owner) return;
    reply.header("cache-control", "no-store");
    return { activity: await sandboxActivity(owner.orgId) };
  });
}
