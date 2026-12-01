// Staff invitations (ONB-02). Owners manage them; preview and accept are
// public and work only with the invitation's secret token.
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { verifiedClaims } from "../../../../platform/auth/authorization.js";
import { createFixedWindowRateLimit, requestIpKey } from "../../../../platform/http/rate-limit.js";
import { staffAuthResponse } from "../../../../platform/auth/staff-session.js";
import {
  acceptInvitation,
  createInvitation,
  listInvitations,
  previewInvitation,
  resendInvitation,
  revokeInvitation,
} from "../../application/invitations.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TOKEN = z.string().trim().min(32).max(128).regex(/^[A-Za-z0-9_-]+$/);

const createBody = z
  .object({
    name: z.string().trim().max(200).optional(),
    role: z.enum(["dispatcher", "secretary", "technician"]),
    email: z.string().trim().email().max(320).optional(),
    phone: z.string().trim().min(7).max(20).optional(),
    branchAccess: z.enum(["all", "specific"]).default("all"),
    branchIds: z.array(z.string().trim().min(1).max(64)).max(200).default([]),
    locale: z.enum(["en", "fr"]).default("fr"),
  })
  .strict();

const acceptBody = z
  .object({
    token: TOKEN,
    name: z.string().trim().min(2).max(200).optional(),
    /** A new password (checked for strength) or, for an existing account, its current password. */
    password: z.string().min(1).max(128),
    email: z.string().trim().email().max(320).optional(),
  })
  .strict();

const publicLimit = createFixedWindowRateLimit({ max: 30, windowMs: 15 * 60 * 1000, key: (req) => `invitation:${requestIpKey(req)}` });

export async function invitationRoutes(app: FastifyInstance) {
  app.get("/invitations", async (req, reply) => {
    const claims = await verifiedClaims(req, reply);
    if (!claims || reply.sent) return;
    if (claims.role !== "owner") return reply.code(403).send({ error: "Only owners manage invitations." });
    if (!UUID.test(claims.orgId)) return reply.code(401).send({ error: "sign in to manage invitations" });
    reply.header("Cache-Control", "no-store");
    return { invitations: await listInvitations(claims.orgId) };
  });

  app.post("/invitations", async (req, reply) => {
    const claims = await verifiedClaims(req, reply);
    if (!claims || reply.sent) return;
    if (claims.role !== "owner") return reply.code(403).send({ error: "Only owners invite staff." });
    if (!UUID.test(claims.orgId) || !UUID.test(claims.userId)) return reply.code(401).send({ error: "sign in to invite staff" });
    const parsed = createBody.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: "Check the highlighted details and try again.", issues: parsed.error.issues.slice(0, 10) });
    const result = await createInvitation({ orgId: claims.orgId, userId: claims.userId, role: claims.role }, parsed.data);
    if (!result.ok) return reply.code(result.code).send({ error: result.error, code: result.errorCode });
    const { ok: _ok, ...body } = result;
    reply.header("Cache-Control", "no-store");
    return reply.code(201).send(body);
  });

  app.post("/invitations/:id/resend", async (req, reply) => {
    const claims = await verifiedClaims(req, reply);
    if (!claims || reply.sent) return;
    if (claims.role !== "owner") return reply.code(403).send({ error: "Only owners manage invitations." });
    const { id } = req.params as { id: string };
    if (!UUID.test(id) || !UUID.test(claims.orgId)) return reply.code(404).send({ error: "invitation not found" });
    const locale = (req.body as { locale?: unknown } | undefined)?.locale === "en" ? "en" : "fr";
    const result = await resendInvitation({ orgId: claims.orgId, userId: claims.userId, role: claims.role }, id, locale);
    if (!result.ok) return reply.code(result.code).send({ error: result.error, code: result.errorCode });
    const { ok: _ok, ...body } = result;
    reply.header("Cache-Control", "no-store");
    return body;
  });

  app.post("/invitations/:id/revoke", async (req, reply) => {
    const claims = await verifiedClaims(req, reply);
    if (!claims || reply.sent) return;
    if (claims.role !== "owner") return reply.code(403).send({ error: "Only owners manage invitations." });
    const { id } = req.params as { id: string };
    if (!UUID.test(id) || !UUID.test(claims.orgId)) return reply.code(404).send({ error: "invitation not found" });
    const result = await revokeInvitation({ orgId: claims.orgId, userId: claims.userId, role: claims.role }, id);
    if (!result.ok) return reply.code(result.code).send({ error: result.error, code: result.errorCode });
    return { ok: true };
  });

  app.post("/invitations/preview", { preHandler: publicLimit }, async (req, reply) => {
    reply.header("Cache-Control", "no-store");
    const parsed = z.object({ token: TOKEN }).strict().safeParse(req.body);
    if (!parsed.success) return reply.code(404).send({ error: "This invitation link is not valid. Ask for a new one.", code: "INVITATION_NOT_FOUND" });
    const result = await previewInvitation(parsed.data.token);
    if (!result.ok) return reply.code(result.code).send({ error: result.error, code: result.errorCode });
    const { ok: _ok, ...body } = result;
    return body;
  });

  app.post("/invitations/accept", { preHandler: publicLimit }, async (req, reply) => {
    reply.header("Cache-Control", "no-store");
    const parsed = acceptBody.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: "Check the highlighted details and try again.", issues: parsed.error.issues.slice(0, 10) });
    const result = await acceptInvitation(parsed.data);
    if (!result.ok) return reply.code(result.code).send({ error: result.error, code: result.errorCode });
    return reply.code(201).send(await staffAuthResponse(app, reply, result.person, req, true));
  });
}
