// Onboarding progress for the signed-in owner (ONB-01 step 6, ONB-04).
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { isOnboardingStepId } from "@nnact/shared";
import { verifiedClaims } from "../../../../platform/auth/authorization.js";
import { markStep, onboardingState, setOnboardingStatus } from "../../application/setup-progress.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const statusBody = z.object({ status: z.enum(["in_progress", "postponed", "completed"]) }).strict();
const stepBody = z.object({ status: z.enum(["done", "skipped", "todo"]) }).strict();

export async function setupRoutes(app: FastifyInstance) {
  app.get("/onboarding/state", async (req, reply) => {
    const claims = await verifiedClaims(req, reply);
    if (!claims || reply.sent) return;
    if (!UUID.test(claims.orgId)) return reply.code(401).send({ error: "sign in to see onboarding" });
    reply.header("Cache-Control", "no-store");
    return onboardingState(claims.orgId);
  });

  app.patch("/onboarding/state", async (req, reply) => {
    const claims = await verifiedClaims(req, reply);
    if (!claims || reply.sent) return;
    if (claims.role !== "owner") return reply.code(403).send({ error: "Only owners manage onboarding." });
    if (!UUID.test(claims.orgId)) return reply.code(401).send({ error: "sign in to manage onboarding" });
    const parsed = statusBody.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: "invalid status" });
    return setOnboardingStatus(claims.orgId, claims.userId, parsed.data.status);
  });

  app.put("/onboarding/steps/:step", async (req, reply) => {
    const claims = await verifiedClaims(req, reply);
    if (!claims || reply.sent) return;
    if (claims.role !== "owner") return reply.code(403).send({ error: "Only owners manage onboarding." });
    if (!UUID.test(claims.orgId)) return reply.code(401).send({ error: "sign in to manage onboarding" });
    const { step } = req.params as { step: string };
    if (!isOnboardingStepId(step)) return reply.code(404).send({ error: "unknown onboarding step" });
    const parsed = stepBody.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: "invalid step status" });
    return markStep(claims.orgId, claims.userId, step, parsed.data.status);
  });
}
