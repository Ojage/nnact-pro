import { visibleJobsWhere } from "../../../jobs/index.js";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { and, eq, ilike, or, sql } from "drizzle-orm";
import { db, orgs, customers, customerAccounts, customerAccountLinks, jobs, estimates, invoices } from "@nnact/db";
import { validatePasswordStrength } from "@nnact/shared";
import { hashPassword, verifyPassword, isCustomerClaims, type CustomerJwtClaims } from "../../../../platform/auth/credentials.js";
import { createFixedWindowRateLimit, requestIpKey } from "../../../../platform/http/rate-limit.js";
import { resolveDefaultOrgId } from "../../../../platform/config/runtime-security.js";
import { ACCESS_TOKEN_TTL_SECONDS, issueRefreshToken, revokeAllRefreshTokens, revokeRefreshToken, rotateRefreshToken } from "../../../../platform/auth/refresh-tokens.js";
import { clearCustomerSessionCookie, setCustomerSessionCookie } from "./customer-session-cookie.js";
import { buildPortalSession } from "../../application/portal-session.js";
import { activePortalLinkForCustomer } from "../../application/customer-auth-context.js";
import { normalizePhone } from "../../../communications/index.js";
import { requestOtp, verifyOtp } from "../../../communications/index.js";
import { isSmsConfigured } from "../../../communications/index.js";
import {
  portalApproveEstimateForActiveLink,
  portalCheckoutForActiveLink,
  portalDeclineEstimateForActiveLink,
  resolveCustomerActiveLink,
} from "../../application/portal-mutations.js";

const checkoutBody = z.object({ invoiceId: z.string().uuid() });
const estimateDecisionBody = z.object({
  optionId: z.string().uuid(),
  signatureName: z.string().trim().max(200).optional(),
});

const registerBody = z.object({
  name: z.string().trim().min(1).max(200),
  email: z.string().trim().email().max(320),
  password: z.string().min(12).max(128),
  orgId: z.string().uuid().optional(),
  phone: z.string().trim().max(50).optional(),
});

const loginBody = z.object({
  email: z.string().trim().email().max(320).optional(),
  phone: z.string().trim().min(7).max(20).optional(),
  password: z.string().min(1).max(128),
}).refine((body) => Boolean(body.email || body.phone), {
  message: "provide an email or phone",
  path: ["email"],
});

const otpRequestBody = z.object({
  phone: z.string().trim().min(7).max(20),
});

const otpVerifyBody = z.object({
  phone: z.string().trim().min(7).max(20),
  code: z.string().trim().regex(/^\d{6}$/),
});

const refreshBody = z.object({
  refreshToken: z.string().trim().min(10).max(512),
});

const passwordResetRequestBody = z
  .object({
    email: z.string().trim().email().max(320).optional(),
    phone: z.string().trim().min(7).max(20).optional(),
  })
  .refine((body) => Boolean(body.email || body.phone), {
    message: "provide an email or phone",
    path: ["email"],
  });

const passwordResetVerifyBody = z
  .object({
    email: z.string().trim().email().max(320).optional(),
    phone: z.string().trim().min(7).max(20).optional(),
    code: z.string().trim().regex(/^\d{6}$/),
    newPassword: z.string().min(12).max(128),
  })
  .refine((body) => Boolean(body.email || body.phone), {
    message: "provide an email or phone",
    path: ["email"],
  });

const authRateLimit = createFixedWindowRateLimit({
  max: 10,
  windowMs: 15 * 60 * 1000,
  key: (request: FastifyRequest) => {
    const body = request.body as { email?: unknown; phone?: unknown } | undefined;
    const identity =
      typeof body?.email === "string"
        ? body.email.trim().toLowerCase()
        : typeof body?.phone === "string"
          ? normalizePhone(body.phone)
          : "unknown";
    return `${requestIpKey(request)}:customer:${identity}`;
  },
});

const registerRateLimit = createFixedWindowRateLimit({
  max: 5,
  windowMs: 60 * 60 * 1000,
  key: (request: FastifyRequest) => `${requestIpKey(request)}:customer-register`,
});

const passwordResetRequestRateLimit = createFixedWindowRateLimit({
  max: 5,
  windowMs: 15 * 60 * 1000,
  key: (request: FastifyRequest) => {
    const body = request.body as { email?: unknown; phone?: unknown } | undefined;
    const identity =
      typeof body?.email === "string"
        ? body.email.trim().toLowerCase()
        : typeof body?.phone === "string"
          ? normalizePhone(body.phone)
          : "unknown";
    return `customer-password-reset:${requestIpKey(request)}:${identity}`;
  },
});

const passwordResetVerifyRateLimit = createFixedWindowRateLimit({
  max: 10,
  windowMs: 15 * 60 * 1000,
  key: (request: FastifyRequest) => {
    const body = request.body as { email?: unknown; phone?: unknown } | undefined;
    const identity =
      typeof body?.email === "string"
        ? body.email.trim().toLowerCase()
        : typeof body?.phone === "string"
          ? normalizePhone(body.phone)
          : "unknown";
    return `customer-password-reset-verify:${requestIpKey(request)}:${identity}`;
  },
});

async function linkedOrgs(accountId: string) {
  const rows = await db
    .select({
      orgId: customerAccountLinks.orgId,
      orgName: orgs.name,
      customerId: customerAccountLinks.customerId,
      linkedVia: customerAccountLinks.linkedVia,
    })
    .from(customerAccountLinks)
    .innerJoin(orgs, eq(customerAccountLinks.orgId, orgs.id))
    .where(eq(customerAccountLinks.accountId, accountId));
  return rows.map((row) => ({
    orgId: row.orgId,
    orgName: row.orgName,
    customerId: row.customerId,
    linkedVia: row.linkedVia,
  }));
}

function signCustomerAccessToken(app: FastifyInstance, account: { id: string; name: string; email: string }) {
  return app.jwt.sign(
    { aud: "customer", accountId: account.id, name: account.name, email: account.email } satisfies CustomerJwtClaims,
    { expiresIn: ACCESS_TOKEN_TTL_SECONDS },
  );
}

async function authResponse(app: FastifyInstance, reply: FastifyReply, account: { id: string; name: string; email: string }, req: FastifyRequest) {
  const accessToken = signCustomerAccessToken(app, account);
  const refresh = await issueRefreshToken({
    subjectType: "customer",
    subjectId: account.id,
    userAgent: req.headers["user-agent"] ?? null,
    ipAddress: requestIpKey(req),
  });
  return {
    accessToken,
    refreshToken: refresh.token,
    expiresIn: ACCESS_TOKEN_TTL_SECONDS,
    user: { id: account.id, name: account.name, email: account.email },
    orgs: await linkedOrgs(account.id),
  };
}

async function verifyCustomerRequest(req: FastifyRequest, reply: FastifyReply) {
  try {
    await req.jwtVerify();
  } catch {
    await reply.code(401).send({ error: "unauthorized" });
    return null;
  }
  if (!isCustomerClaims(req.user)) {
    await reply.code(401).send({ error: "invalid customer session" });
    return null;
  }
  return req.user;
}

async function resolveTargetOrgId(requested?: string) {
  const orgId = requested ?? resolveDefaultOrgId();
  if (!orgId) return null;
  const [org] = await db.select({ id: orgs.id, environment: orgs.environment }).from(orgs).where(eq(orgs.id, orgId)).limit(1);
  // Real customers never sign up into a sandbox; sandbox testing uses portal links.
  return org && org.environment === "production" ? org.id : null;
}

export async function customerAuthRoutes(app: FastifyInstance) {
  app.post("/register", { preHandler: registerRateLimit }, async (req, reply) => {
    reply.header("Cache-Control", "no-store");
    const parsed = registerBody.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });

    const passwordError = validatePasswordStrength(parsed.data.password);
    if (passwordError) return reply.code(400).send({ error: passwordError });

    const email = parsed.data.email.toLowerCase();
    const orgId = await resolveTargetOrgId(parsed.data.orgId);
    if (!orgId) {
      return reply.code(400).send({
        error: "organization is not configured for customer signup",
        hint: "Set DEFAULT_ORG_ID on the API server or pass orgId during registration.",
      });
    }

    const result = await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`customer:${email}`}))`);
      const [existingAccount] = await tx.select({ id: customerAccounts.id }).from(customerAccounts).where(eq(customerAccounts.email, email)).limit(1);
      if (existingAccount) return { conflict: true as const };

      const [account] = await tx
        .insert(customerAccounts)
        .values({ email, name: parsed.data.name, passwordHash: await hashPassword(parsed.data.password) })
        .returning();

      const [customer] = await tx
        .insert(customers)
        .values({ orgId, name: parsed.data.name, email, phone: parsed.data.phone ?? null })
        .returning();

      await tx.insert(customerAccountLinks).values({
        orgId,
        customerId: customer.id,
        accountId: account.id,
        linkedVia: "signup",
      });

      return { conflict: false as const, account };
    });

    if (result.conflict) return reply.code(409).send({ error: "an account with this email already exists" });
    return reply.code(201).send(await authResponse(app, reply, result.account, req));
  });

  app.post("/login", { preHandler: authRateLimit }, async (req, reply) => {
    reply.header("Cache-Control", "no-store");
    const parsed = loginBody.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    const email = parsed.data.email?.trim().toLowerCase();
    const phone = parsed.data.phone ? normalizePhone(parsed.data.phone) : undefined;

    let account;
    if (phone) {
      [account] = await db.select().from(customerAccounts).where(eq(customerAccounts.phone, phone)).limit(1);
    } else {
      const lookupEmail = email!;
      [account] = await db.select().from(customerAccounts).where(eq(customerAccounts.email, lookupEmail)).limit(1);
    }
    if (!account?.active || !(await verifyPassword(parsed.data.password, account.passwordHash))) {
      return reply.code(401).send({ error: "The email, phone, or code doesn't match our records." });
    }

    return authResponse(app, reply, account, req);
  });

  app.post("/otp/request", { preHandler: authRateLimit }, async (req, reply) => {
    reply.header("Cache-Control", "no-store");
    if (!(await isSmsConfigured())) {
      return reply.code(503).send({ error: "We couldn't send a code right now. Please try again shortly.", hint: "configure the SMS provider in the owner dashboard" });
    }
    const parsed = otpRequestBody.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    const phone = normalizePhone(parsed.data.phone);

    const [account] = await db.select({ id: customerAccounts.id, phone: customerAccounts.phone }).from(customerAccounts).where(eq(customerAccounts.phone, phone)).limit(1);
    // Do not reveal whether the number is registered.
    if (!account) return reply.code(202).send({ sent: true, message: "if the number is registered, a code was sent" });

    const result = await requestOtp(phone, "phone", "login");
    return reply.code(202).send({ sent: result.sent, ...(result.devCode ? { devCode: result.devCode } : {}) });
  });

  app.post("/otp/verify", async (req, reply) => {
    reply.header("Cache-Control", "no-store");
    const parsed = otpVerifyBody.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    const phone = normalizePhone(parsed.data.phone);

    const [account] = await db.select().from(customerAccounts).where(eq(customerAccounts.phone, phone)).limit(1);
    if (!account?.active) return reply.code(401).send({ error: "The email, phone, or code doesn't match our records." });

    const result = await verifyOtp(phone, parsed.data.code, "login");
    if (!result.ok) {
      const reason = result.reason === "too_many_attempts" ? "Too many attempts. Wait a few minutes and try again." : "That code is invalid or has expired. Request a new one.";
      return reply.code(401).send({ error: reason });
    }

    await db.update(customerAccounts).set({ phoneVerifiedAt: new Date() }).where(eq(customerAccounts.id, account.id));

    return authResponse(app, reply, account, req);
  });

  app.post("/password-reset/request", { preHandler: passwordResetRequestRateLimit }, async (req, reply) => {
    reply.header("Cache-Control", "no-store");
    const parsed = passwordResetRequestBody.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });

    const email = parsed.data.email?.trim().toLowerCase();
    const phone = parsed.data.phone ? normalizePhone(parsed.data.phone) : undefined;

    const [account] = email
      ? await db.select({ id: customerAccounts.id, active: customerAccounts.active, email: customerAccounts.email, phone: customerAccounts.phone }).from(customerAccounts).where(eq(customerAccounts.email, email)).limit(1)
      : await db.select({ id: customerAccounts.id, active: customerAccounts.active, email: customerAccounts.email, phone: customerAccounts.phone }).from(customerAccounts).where(eq(customerAccounts.phone, phone!)).limit(1);

    // Do not reveal whether the email/phone is registered.
    let devCode: string | undefined;
    if (account?.active) {
      try {
        if (email) {
          const result = await requestOtp(email, "email", "password_reset");
          devCode = result.devCode;
        } else {
          const result = await requestOtp(phone!, "phone", "password_reset");
          devCode = result.devCode;
        }
      } catch {
        // Delivery failure in production — respond generically.
      }
    }

    return reply.code(202).send({
      sent: true,
      message: "if the email or phone is registered, a code was sent",
      ...(devCode ? { devCode } : {}),
    });
  });

  app.post("/password-reset/verify", { preHandler: passwordResetVerifyRateLimit }, async (req, reply) => {
    reply.header("Cache-Control", "no-store");
    const parsed = passwordResetVerifyBody.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });

    const email = parsed.data.email?.trim().toLowerCase();
    const phone = parsed.data.phone ? normalizePhone(parsed.data.phone) : undefined;

    const [account] = email
      ? await db
          .select({
            id: customerAccounts.id,
            active: customerAccounts.active,
            email: customerAccounts.email,
            phone: customerAccounts.phone,
            name: customerAccounts.name,
          })
          .from(customerAccounts)
          .where(eq(customerAccounts.email, email))
          .limit(1)
      : await db
          .select({
            id: customerAccounts.id,
            active: customerAccounts.active,
            email: customerAccounts.email,
            phone: customerAccounts.phone,
            name: customerAccounts.name,
          })
          .from(customerAccounts)
          .where(eq(customerAccounts.phone, phone!))
          .limit(1_00);

    if (!account?.active) return reply.code(401).send({ error: "The email, phone, or code doesn't match our records." });

    const channel: "email" | "phone" = email ? "email" : "phone";
    const result = await verifyOtp(email ?? phone!, parsed.data.code, "password_reset", channel);
    if (!result.ok) {
      const reason = result.reason === "too_many_attempts" ? "Too many attempts. Wait a few minutes and try again." : "That code is invalid or has expired. Request a new one.";
      return reply.code(401).send({ error: reason });
    }

    const passwordError = validatePasswordStrength(parsed.data.newPassword);
    if (passwordError) return reply.code(400).send({ error: passwordError });

    await db
      .update(customerAccounts)
      .set({ passwordHash: await hashPassword(parsed.data.newPassword) })
      .where(eq(customerAccounts.id, account.id));

    await revokeAllRefreshTokens("customer", account.id);

    return authResponse(app, reply, account, req);
  });

  app.post("/refresh", async (req, reply) => {
    reply.header("Cache-Control", "no-store");
    const parsed = refreshBody.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });

    const rotated = await rotateRefreshToken({
      presentedToken: parsed.data.refreshToken,
      userAgent: req.headers["user-agent"] ?? null,
      ipAddress: requestIpKey(req),
    });
    if (rotated.kind !== "ok" || rotated.subjectType !== "customer") {
      return reply.code(401).send({ error: "invalid refresh token" });
    }

    const [account] = await db.select().from(customerAccounts).where(eq(customerAccounts.id, rotated.subjectId)).limit(1);
    if (!account?.active) return reply.code(401).send({ error: "account inactive" });

    return {
      accessToken: signCustomerAccessToken(app, account),
      refreshToken: rotated.refreshToken,
      expiresIn: ACCESS_TOKEN_TTL_SECONDS,
      user: { id: account.id, name: account.name, email: account.email },
      orgs: await linkedOrgs(account.id),
    };
  });

  app.post("/logout", async (req, reply) => {
    reply.header("Cache-Control", "no-store");
    const parsed = refreshBody.safeParse(req.body ?? {});
    if (parsed.success) await revokeRefreshToken(parsed.data.refreshToken);
    clearCustomerSessionCookie(reply);
    return { ok: true };
  });

  app.get("/me", async (req, reply) => {
    reply.header("Cache-Control", "no-store");
    const claims = await verifyCustomerRequest(req, reply);
    if (!claims) return;

    const [account] = await db
      .select({ id: customerAccounts.id, name: customerAccounts.name, email: customerAccounts.email })
      .from(customerAccounts)
      .where(eq(customerAccounts.id, claims.accountId))
      .limit(1);
    if (!account) return reply.code(404).send({ error: "account not found" });

    return { user: account, orgs: await linkedOrgs(account.id) };
  });

  app.get("/orgs/:orgId/workspace", async (req, reply) => {
    reply.header("Cache-Control", "no-store");
    const claims = await verifyCustomerRequest(req, reply);
    if (!claims) return;
    const { orgId } = req.params as { orgId: string };

    const [link] = await db
      .select()
      .from(customerAccountLinks)
      .where(and(eq(customerAccountLinks.accountId, claims.accountId), eq(customerAccountLinks.orgId, orgId)))
      .limit(1);
    if (!link) return reply.code(404).send({ error: "not linked to this business" });

    const active = await activePortalLinkForCustomer(orgId, link.customerId);
    if (!active) return reply.code(404).send({ error: "customer workspace unavailable" });

    const session = await buildPortalSession(active);
    if (!session) return reply.code(410).send({ error: "no portal views available" });
    return session;
  });

  app.post("/orgs/:orgId/checkout", async (req, reply) => {
    reply.header("Cache-Control", "no-store");
    const claims = await verifyCustomerRequest(req, reply);
    if (!claims) return;
    const { orgId } = req.params as { orgId: string };
    const parsed = checkoutBody.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });

    const active = await resolveCustomerActiveLink(claims.accountId, orgId);
    if (!active) return reply.code(404).send({ error: "not linked to this business" });

    const result = await portalCheckoutForActiveLink(active, parsed.data.invoiceId, reply, {
      successUrl: "nnactcustomer://portal?paid=1",
      cancelUrl: "nnactcustomer://portal",
    });
    if (!result) return;
    return result;
  });

  app.post("/orgs/:orgId/estimates/:estimateId/approve", async (req, reply) => {
    reply.header("Cache-Control", "no-store");
    const claims = await verifyCustomerRequest(req, reply);
    if (!claims) return;
    const { orgId, estimateId } = req.params as { orgId: string; estimateId: string };
    const parsed = estimateDecisionBody.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });

    const active = await resolveCustomerActiveLink(claims.accountId, orgId);
    if (!active) return reply.code(404).send({ error: "not linked to this business" });

    const result = await portalApproveEstimateForActiveLink(active, estimateId, parsed.data, reply);
    if (!result) return;
    return result;
  });

  app.post("/orgs/:orgId/estimates/:estimateId/decline", async (req, reply) => {
    reply.header("Cache-Control", "no-store");
    const claims = await verifyCustomerRequest(req, reply);
    if (!claims) return;
    const { orgId, estimateId } = req.params as { orgId: string; estimateId: string };

    const active = await resolveCustomerActiveLink(claims.accountId, orgId);
    if (!active) return reply.code(404).send({ error: "not linked to this business" });

    const result = await portalDeclineEstimateForActiveLink(active, estimateId, reply);
    if (!result) return;
    return result;
  });

  app.get("/orgs/:orgId/search", async (req, reply) => {
    reply.header("Cache-Control", "no-store");
    const claims = await verifyCustomerRequest(req, reply);
    if (!claims) return;
    const { orgId } = req.params as { orgId: string };
    const { q } = req.query as { q?: string };

    const [link] = await db
      .select({ customerId: customerAccountLinks.customerId })
      .from(customerAccountLinks)
      .where(and(eq(customerAccountLinks.accountId, claims.accountId), eq(customerAccountLinks.orgId, orgId)))
      .limit(1);
    if (!link) return reply.code(404).send({ error: "not linked to this business" });

    if (!q || q.trim().length < 2) {
      return { jobs: [], estimates: [], invoices: [] };
    }

    const term = `%${q.trim()}%`;
    const customerId = link.customerId;

    const [jobResults, estimateResults, invoiceResults] = await Promise.all([
      db
        .select({ id: jobs.id, title: jobs.title, status: jobs.status })
        .from(jobs)
        .where(visibleJobsWhere(and(eq(jobs.orgId, orgId), eq(jobs.customerId, customerId), ilike(jobs.title, term))))
        .limit(6),
      db
        .select({ id: estimates.id, number: estimates.number, status: estimates.status })
        .from(estimates)
        .innerJoin(jobs, eq(estimates.jobId, jobs.id))
        .where(visibleJobsWhere(
          and(
            eq(estimates.orgId, orgId),
            eq(jobs.customerId, customerId),
            or(ilike(estimates.number, term), ilike(jobs.title, term)),
          ),
        ))
        .limit(6),
      db
        .select({ id: invoices.id, number: invoices.number, status: invoices.status })
        .from(invoices)
        .innerJoin(jobs, eq(invoices.jobId, jobs.id))
        .where(visibleJobsWhere(
          and(eq(invoices.orgId, orgId), eq(jobs.customerId, customerId), ilike(invoices.number, term)),
        ))
        .limit(6),
    ]);

    return { jobs: jobResults, estimates: estimateResults, invoices: invoiceResults };
  });
}
