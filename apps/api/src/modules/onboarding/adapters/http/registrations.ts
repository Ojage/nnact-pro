// Public registration routes (ONB-01). No session; the registration key is
// the client's secret. Rate-limited per IP.
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { createFixedWindowRateLimit, requestIpKey } from "../../../../platform/http/rate-limit.js";
import { publicRegistrationEnabled } from "../../../../platform/config/runtime-security.js";
import { staffAuthResponse } from "../../../../platform/auth/staff-session.js";
import { completeRegistration, createCompanyForIdentity, registrationStatus, resendRegistrationCode, startRegistration } from "../../application/registration.js";
import { identityIdForClaims } from "../../../../platform/auth/identity.js";
import { isStaffClaims } from "../../../../platform/auth/credentials.js";
import { onboardingState } from "../../application/setup-progress.js";

const KEY = z.string().trim().min(22).max(128).regex(/^[A-Za-z0-9_-]+$/);

const startBody = z
  .object({
    registrationKey: KEY,
    businessName: z.string().trim().min(2).max(200),
    ownerName: z.string().trim().min(2).max(200),
    phone: z.string().trim().min(7).max(20),
    email: z.string().trim().email().max(320).optional().or(z.literal("").transform(() => undefined)),
    password: z.string().min(12).max(128),
    locale: z.enum(["en", "fr"]).default("fr"),
    businessInfo: z
      .object({
        city: z.string().trim().max(120).optional(),
        region: z.string().trim().max(120).optional(),
        address: z.string().trim().max(300).optional(),
        trades: z.array(z.string().trim().min(1).max(60)).max(20).optional(),
        teamSize: z.string().trim().max(20).optional(),
        timezone: z.string().trim().max(60).optional(),
      })
      .strict()
      .default({}),
  })
  .strict();

const companyBody = z
  .object({
    registrationKey: KEY,
    businessName: z.string().trim().min(2).max(200),
    locale: z.enum(["en", "fr"]).default("fr"),
    businessInfo: startBody.shape.businessInfo,
  })
  .strict();

const keyBody = z.object({ registrationKey: KEY }).strict();
const completeBody = z.object({ registrationKey: KEY, code: z.string().trim().regex(/^\d{6}$/).optional() }).strict();

const limit = createFixedWindowRateLimit({ max: 30, windowMs: 60 * 60 * 1000, key: (req) => `onboarding:${requestIpKey(req)}` });

export async function registrationRoutes(app: FastifyInstance) {
  app.post("/onboarding/registrations", { preHandler: limit }, async (req, reply) => {
    reply.header("Cache-Control", "no-store");
    if (!publicRegistrationEnabled()) {
      return reply.code(403).send({ error: "Registration is closed on this server. Ask its administrator for an invitation.", code: "REGISTRATION_DISABLED" });
    }
    const parsed = startBody.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: "Check the highlighted details and try again.", issues: parsed.error.issues.slice(0, 10) });
    const result = await startRegistration(parsed.data);
    if (!result.ok) return reply.code(result.code).send({ error: result.error, code: result.errorCode });
    return reply.code(result.created ? 201 : 200).send(result.status);
  });

  app.post("/onboarding/registrations/resume", { preHandler: limit }, async (req, reply) => {
    reply.header("Cache-Control", "no-store");
    const parsed = keyBody.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: "invalid registration key" });
    const result = await registrationStatus(parsed.data.registrationKey);
    if (!result.ok) return reply.code(result.code).send({ error: result.error, code: result.errorCode });
    return result.status;
  });

  app.post("/onboarding/registrations/resend", { preHandler: limit }, async (req, reply) => {
    reply.header("Cache-Control", "no-store");
    const parsed = keyBody.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: "invalid registration key" });
    const result = await resendRegistrationCode(parsed.data.registrationKey);
    if (!result.ok) return reply.code(result.code).send({ error: result.error, code: result.errorCode });
    return result.status;
  });

  app.post("/onboarding/registrations/complete", { preHandler: limit }, async (req, reply) => {
    reply.header("Cache-Control", "no-store");
    const parsed = completeBody.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: "Enter the 6-digit code we sent you." });
    const result = await completeRegistration(parsed.data.registrationKey, parsed.data.code);
    if (!result.ok) return reply.code(result.code).send({ error: result.error, code: result.errorCode });
    const session = await staffAuthResponse(app, reply, result.person, req, true);
    return reply.code(201).send({
      ...session,
      org: result.org,
      branch: result.branch,
      onboarding: await onboardingState(result.org.id),
    });
  });

  // A signed-in person adds a company under their existing identity.
  app.post("/onboarding/organizations", { preHandler: limit }, async (req, reply) => {
    reply.header("Cache-Control", "no-store");
    try {
      await req.jwtVerify();
    } catch {
      return reply.code(401).send({ error: "Sign in first, then add your company.", code: "SIGN_IN_REQUIRED" });
    }
    const identityId = isStaffClaims(req.user) ? await identityIdForClaims(req.user) : null;
    if (!identityId) return reply.code(401).send({ error: "Sign in first, then add your company.", code: "SIGN_IN_REQUIRED" });
    const parsed = companyBody.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: "Check the highlighted details and try again.", issues: parsed.error.issues.slice(0, 10) });
    const result = await createCompanyForIdentity(identityId, parsed.data);
    if (!result.ok) return reply.code(result.code).send({ error: result.error, code: result.errorCode });
    const session = await staffAuthResponse(app, reply, result.person, req, true);
    return reply.code(201).send({ ...session, org: result.org, branch: result.branch, onboarding: await onboardingState(result.org.id) });
  });
}
