import type { FastifyInstance, FastifyRequest } from "fastify";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db, users } from "@nnact/db";
import { verifiedClaims } from "../../../../platform/auth/authorization.js";
import { staffAuthResponse } from "../../../../platform/auth/staff-session.js";
import { createFixedWindowRateLimit, requestIpKey } from "../../../../platform/http/rate-limit.js";
import { createAuthorization, redeemAuthorization } from "../../application/authorizations.js";
import { isLoopbackRedirect, isValidChallenge } from "../../domain/pkce.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const authorizeBody = z.object({
  codeChallenge: z.string(),
  codeChallengeMethod: z.literal("S256"),
  redirectUri: z.string().max(200),
  deviceName: z.string().trim().min(1).max(80),
  platform: z.enum(["windows", "linux", "macos"]),
});

const tokenBody = z.object({
  code: z.string().min(20).max(200),
  codeVerifier: z.string().min(43).max(128),
  redirectUri: z.string().max(200),
});

const exchangeRateLimit = createFixedWindowRateLimit({
  max: 20,
  windowMs: 15 * 60 * 1000,
  key: (request: FastifyRequest) => `desktop-token:${requestIpKey(request)}`,
});

/**
 * Browser sign-in for the desktop app (OAuth 2.0 for native apps: loopback
 * redirect + PKCE). The signed-in person approves in the console, which calls
 * /authorizations; the app then calls /tokens with the code and its verifier.
 */
export async function desktopRoutes(app: FastifyInstance) {
  app.post("/authorizations", async (req, reply) => {
    reply.header("Cache-Control", "no-store");
    const claims = await verifiedClaims(req, reply);
    if (!claims || reply.sent) return;
    // SECURITY: only a real signed-in person can approve an app (never the development fallback).
    // WHY: a sandbox session approves the person's real membership; the
    // environment they chose follows them into the app as usual.
    const userId = claims.homeUserId ?? claims.userId;
    if (!UUID.test(userId)) return reply.code(401).send({ error: "sign in to approve the desktop app", code: "UNAUTHENTICATED" });
    const parsed = authorizeBody.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: "invalid desktop sign-in request", code: "INVALID_REQUEST" });
    const body = parsed.data;
    if (!isValidChallenge(body.codeChallenge) || !isLoopbackRedirect(body.redirectUri)) {
      return reply.code(400).send({ error: "invalid desktop sign-in request", code: "INVALID_REQUEST" });
    }
    const code = await createAuthorization({ userId, ...body });
    return { code, redirectUri: body.redirectUri };
  });

  app.post("/tokens", { preHandler: exchangeRateLimit }, async (req, reply) => {
    reply.header("Cache-Control", "no-store");
    const parsed = tokenBody.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: "invalid_grant", code: "INVALID_GRANT" });
    const redeemed = await redeemAuthorization(parsed.data);
    if (!redeemed.ok) return reply.code(400).send({ error: "invalid_grant", code: "INVALID_GRANT" });
    const [user] = await db.select().from(users).where(eq(users.id, redeemed.userId)).limit(1);
    if (!user?.active) return reply.code(401).send({ error: "account inactive", code: "ACCOUNT_INACTIVE" });
    const person = {
      id: user.id,
      orgId: user.orgId,
      role: user.role,
      name: user.name,
      email: user.email,
      mustChangePassword: user.mustChangePassword,
      identityId: user.identityId,
    };
    // Short-lived access token plus a refresh token; no browser cookie.
    return staffAuthResponse(app, reply, person, req, false);
  });
}
