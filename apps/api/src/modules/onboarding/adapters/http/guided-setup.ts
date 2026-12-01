// Guided setup (ONB-04) and spreadsheet import (ONB-05) for the signed-in office.
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { IMPORT_LIMITS } from "@nnact/shared";
import { verifiedClaims } from "../../../../platform/auth/authorization.js";
import { GUIDED_STEP_SCHEMAS, guidedSetup, isGuidedStep, saveGuidedStep } from "../../application/guided-setup.js";
import { importSpreadsheet } from "../../application/spreadsheet-import.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const importBody = z
  .object({
    kind: z.enum(["customers", "equipment"]),
    csv: z.string().min(1).max(IMPORT_LIMITS.maxBytes),
    mapping: z.record(z.string(), z.number().int().min(0).max(200).nullable()).optional(),
    commit: z.boolean().default(false),
  })
  .strict();

export async function guidedSetupRoutes(app: FastifyInstance) {
  app.get("/onboarding/setup", async (req, reply) => {
    const claims = await verifiedClaims(req, reply);
    if (!claims || reply.sent) return;
    if (!UUID.test(claims.orgId)) return reply.code(401).send({ error: "sign in to set up your business" });
    reply.header("cache-control", "no-store");
    return guidedSetup(claims.orgId);
  });

  app.put("/onboarding/setup/:step", async (req, reply) => {
    const claims = await verifiedClaims(req, reply);
    if (!claims || reply.sent) return;
    if (claims.role !== "owner") return reply.code(403).send({ error: "Only owners change business setup." });
    if (!UUID.test(claims.orgId)) return reply.code(401).send({ error: "sign in to set up your business" });
    const { step } = req.params as { step: string };
    if (!isGuidedStep(step)) return reply.code(404).send({ error: "unknown setup step" });
    const parsed = GUIDED_STEP_SCHEMAS[step].safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: "Check the highlighted details and try again.", issues: parsed.error.issues.slice(0, 10) });
    try {
      return await saveGuidedStep(claims.orgId, claims.userId, step, parsed.data);
    } catch (error) {
      if (error instanceof Error && (error as { statusCode?: number }).statusCode === 400) return reply.code(400).send({ error: error.message });
      throw error;
    }
  });

  app.post("/onboarding/imports", { bodyLimit: IMPORT_LIMITS.maxBytes + 64 * 1024 }, async (req, reply) => {
    const claims = await verifiedClaims(req, reply);
    if (!claims || reply.sent) return;
    if (claims.role !== "owner" && claims.role !== "dispatcher") return reply.code(403).send({ error: "Only owners and dispatchers import records." });
    if (!UUID.test(claims.orgId)) return reply.code(401).send({ error: "sign in to import" });
    const parsed = importBody.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: "Upload a CSV file of at most 2 MB.", issues: parsed.error.issues.slice(0, 5) });
    const lines = parsed.data.csv.split(/\r?\n/).length;
    if (lines > IMPORT_LIMITS.maxRows + 1) return reply.code(400).send({ error: `Import at most ${IMPORT_LIMITS.maxRows} rows at a time.` });
    reply.header("cache-control", "no-store");
    return importSpreadsheet({ orgId: claims.orgId, userId: claims.userId }, parsed.data);
  });
}
