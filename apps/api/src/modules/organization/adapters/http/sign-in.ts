import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { and, eq, sql } from "drizzle-orm";
import { db, identities, orgs, users } from "@nnact/db";
import { validatePasswordStrength } from "@nnact/shared";
import {
  hashPassword,
  verifyPassword,
  isIdentitySelectionClaims,
  isStaffClaims,
} from "../../../../platform/auth/credentials.js";
import { createFixedWindowRateLimit, requestIpKey } from "../../../../platform/http/rate-limit.js";
import { publicRegistrationEnabled } from "../../../../platform/config/runtime-security.js";
import { clearSessionCookie, setSessionCookie } from "../../../../platform/auth/session-cookie.js";
import {
  revokeAllRefreshTokens,
  revokeRefreshToken,
  rotateRefreshToken,
} from "../../../../platform/auth/refresh-tokens.js";
import {
  ensureIdentityForMembership,
  identityByContact,
  identityIdForClaims,
  identityForLogin,
  membershipsOf,
  personForMembership,
  setIdentityPassword,
} from "../../../../platform/auth/identity.js";
import type { IdentityRow } from "../../../../platform/auth/identity.js";
import {
  WEB_STAFF_SESSION_SECONDS,
  chosenSandbox,
  publicUser,
  signStaffAccessToken,
  staffAuthResponse,
} from "../../../../platform/auth/staff-session.js";
import { normalizePhone } from "../../../communications/index.js";
import { requestOtp, verifyOtp } from "../../../communications/index.js";
import { isSmsConfigured } from "../../../communications/index.js";

const registerBody = z.object({
  orgName: z.string().trim().min(1).max(200),
  name: z.string().trim().min(1).max(200),
  email: z.string().trim().email().max(320),
  password: z.string().min(12).max(128),
});

const SELECTION_TOKEN_SECONDS = 5 * 60;

const selectBody = z.object({
  selectionToken: z.string().min(20).max(2048),
  membershipId: z.string().uuid(),
}).strict();

/** The identity of the current staff session (its home identity in the sandbox). */
async function sessionIdentity(req: FastifyRequest): Promise<string | null> {
  try {
    await req.jwtVerify();
  } catch {
    return null;
  }
  return isStaffClaims(req.user) ? identityIdForClaims(req.user) : null;
}

function otpMembership(req: FastifyRequest): string | undefined {
  const value = (req.body as { membershipId?: unknown } | undefined)?.membershipId;
  return typeof value === "string" && /^[0-9a-f-]{36}$/i.test(value) ? value : undefined;
}

const loginBody = z.object({
  email: z.string().trim().email().max(320).optional(),
  phone: z.string().trim().min(7).max(20).optional(),
  password: z.string().min(1).max(128),
  /** Optional: sign straight in to this membership when the person has several. */
  membershipId: z.string().uuid().optional(),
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
  membershipId: z.string().uuid().optional(),
});

const changePasswordBody = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(12).max(128),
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

const registerRateLimit = createFixedWindowRateLimit({
  max: 5,
  windowMs: 60 * 60 * 1000,
  key: requestIpKey,
});

const loginRateLimit = createFixedWindowRateLimit({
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
    return `${requestIpKey(request)}:${identity}`;
  },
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
    return `password-reset:${requestIpKey(request)}:${identity}`;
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
    return `password-reset-verify:${requestIpKey(request)}:${identity}`;
  },
});

export async function authRoutes(app: FastifyInstance) {
  app.post("/register", { preHandler: registerRateLimit }, async (req, reply) => {
    reply.header("Cache-Control", "no-store");
    if (!publicRegistrationEnabled()) {
      return reply.code(403).send({
        error: "public registration is disabled",
        hint: "An owner can temporarily enable NNPALLOW_PUBLIC_REGISTRATION during controlled onboarding.",
      });
    }

    const parsed = registerBody.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });

    const passwordError = validatePasswordStrength(parsed.data.password);
    if (passwordError) return reply.code(400).send({ error: passwordError });

    const { orgName, name, password } = parsed.data;
    const email = parsed.data.email.toLowerCase();

    const result = await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${email}))`);
      const [existing] = await tx.select({ id: users.id }).from(users).where(and(eq(users.email, email), eq(users.active, true))).limit(1);
      if (existing || (await identityByContact({ email }, tx))) return { conflict: true as const };

      const passwordHash = await hashPassword(password);
      const [identity] = await tx.insert(identities).values({ email, name, passwordHash }).returning({ id: identities.id });
      const [org] = await tx.insert(orgs).values({ name: orgName }).returning();
      const [user] = await tx
        .insert(users)
        .values({
          orgId: org.id,
          identityId: identity!.id,
          email,
          name,
          role: "owner",
          passwordHash,
          mustChangePassword: false,
        })
        .returning();
      return { conflict: false as const, org, user };
    });

    if (result.conflict) return reply.code(409).send({ error: "an account with this email already exists" });

    const payload = await staffAuthResponse(app, reply, {
      ...result.user,
      mustChangePassword: result.user.mustChangePassword,
    }, req, true);
    return reply.code(201).send(payload);
  });

  /** Signs a person in to one membership, or asks them to pick an organization. */
  async function signInIdentity(
    reply: FastifyReply,
    req: FastifyRequest,
    identity: IdentityRow,
    membershipId: string | undefined,
  ) {
    if (identity.status !== "active") {
      return reply.code(403).send({ error: "This account is suspended. Contact your administrator.", code: "IDENTITY_SUSPENDED" });
    }
    const list = await membershipsOf(identity.id);
    if (!list.length) {
      return reply.code(403).send({ error: "You are not a member of any organization yet. Ask for an invitation, or register your business.", code: "NO_MEMBERSHIP" });
    }
    const chosen = membershipId ?? (list.length === 1 ? list[0]!.membershipId : undefined);
    if (!chosen) {
      const selectionToken = app.jwt.sign({ aud: "identity-select", identityId: identity.id }, { expiresIn: SELECTION_TOKEN_SECONDS });
      return reply.send({ organizationRequired: true, memberships: list, selectionToken, identityId: identity.id });
    }
    const person = await personForMembership(identity.id, chosen);
    if (!person) return reply.code(403).send({ error: "You are not a member of this organization.", code: "NOT_A_MEMBER" });
    return reply.send(await staffAuthResponse(app, reply, person, req, true));
  }

  app.post("/login", { preHandler: loginRateLimit }, async (req, reply) => {
    reply.header("Cache-Control", "no-store");
    const parsed = loginBody.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    const email = parsed.data.email?.trim().toLowerCase();
    const phone = parsed.data.phone ? normalizePhone(parsed.data.phone) : undefined;

    const identity = await identityForLogin(phone ? { phone } : { email });
    if (!identity?.passwordHash || !(await verifyPassword(parsed.data.password, identity.passwordHash))) {
      return reply.code(401).send({ error: "The email, phone, or code doesn't match our records." });
    }
    return signInIdentity(reply, req, identity, parsed.data.membershipId);
  });

  app.post("/select-organization", { preHandler: loginRateLimit }, async (req, reply) => {
    reply.header("Cache-Control", "no-store");
    const parsed = selectBody.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    let claims: unknown;
    try {
      claims = app.jwt.verify(parsed.data.selectionToken);
    } catch {
      return reply.code(401).send({ error: "Sign in again to choose an organization.", code: "SELECTION_EXPIRED" });
    }
    if (!isIdentitySelectionClaims(claims)) return reply.code(401).send({ error: "Sign in again to choose an organization." });
    const [identity] = await db.select().from(identities).where(eq(identities.id, claims.identityId)).limit(1);
    if (!identity) return reply.code(401).send({ error: "Sign in again to choose an organization." });
    return signInIdentity(reply, req, identity, parsed.data.membershipId);
  });

  app.get("/memberships", async (req, reply) => {
    reply.header("Cache-Control", "no-store");
    const identityId = await sessionIdentity(req);
    if (!identityId) return reply.code(401).send({ error: "authentication required" });
    return { identityId, memberships: await membershipsOf(identityId) };
  });

  app.post("/switch-organization", async (req, reply) => {
    reply.header("Cache-Control", "no-store");
    const identityId = await sessionIdentity(req);
    if (!identityId) return reply.code(401).send({ error: "authentication required" });
    const parsed = z.object({ membershipId: z.string().uuid() }).strict().safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    const [identity] = await db.select().from(identities).where(eq(identities.id, identityId)).limit(1);
    if (!identity) return reply.code(401).send({ error: "authentication required" });
    return signInIdentity(reply, req, identity, parsed.data.membershipId);
  });

  app.post("/otp/request", { preHandler: loginRateLimit }, async (req, reply) => {
    reply.header("Cache-Control", "no-store");
    if (!(await isSmsConfigured())) {
      return reply.code(503).send({ error: "We couldn't send a code right now. Please try again shortly.", hint: "configure the SMS provider in the owner dashboard" });
    }
    const parsed = otpRequestBody.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    const phone = normalizePhone(parsed.data.phone);

    const user = await identityForLogin({ phone });
    // Do not reveal whether the phone number is registered.
    if (!user) return reply.code(202).send({ sent: true, message: "if the number is registered, a code was sent" });

    const result = await requestOtp(phone, "phone", "login");
    return reply.code(202).send({ sent: result.sent, ...(result.devCode ? { devCode: result.devCode } : {}) });
  });

  app.post("/otp/verify", async (req, reply) => {
    reply.header("Cache-Control", "no-store");
    const parsed = otpVerifyBody.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    const phone = normalizePhone(parsed.data.phone);

    const identity = await identityForLogin({ phone });
    if (!identity) return reply.code(401).send({ error: "The email, phone, or code doesn't match our records." });

    const result = await verifyOtp(phone, parsed.data.code, "login");
    if (!result.ok) {
      const reason = result.reason === "too_many_attempts" ? "Too many attempts. Wait a few minutes and try again." : "That code is invalid or has expired. Request a new one.";
      return reply.code(401).send({ error: reason });
    }

    const verifiedAt = new Date();
    await db.update(identities).set({ phoneVerifiedAt: verifiedAt, updatedAt: verifiedAt }).where(eq(identities.id, identity.id));
    await db.update(users).set({ phoneVerifiedAt: verifiedAt }).where(eq(users.identityId, identity.id));
    return signInIdentity(reply, req, identity, otpMembership(req));
  });

  app.post("/password-reset/request", { preHandler: passwordResetRequestRateLimit }, async (req, reply) => {
    reply.header("Cache-Control", "no-store");
    const parsed = passwordResetRequestBody.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });

    const email = parsed.data.email?.trim().toLowerCase();
    const phone = parsed.data.phone ? normalizePhone(parsed.data.phone) : undefined;

    const identity = await identityForLogin(email ? { email } : { phone });

    // Do not reveal whether the email/phone is registered.
    let devCode: string | undefined;
    if (identity?.status === "active") {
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

    const identity = await identityForLogin(email ? { email } : { phone });
    if (!identity || identity.status !== "active") return reply.code(401).send({ error: "The email, phone, or code doesn't match our records." });

    const channel: "email" | "phone" = email ? "email" : "phone";
    const result = await verifyOtp(email ?? phone!, parsed.data.code, "password_reset", channel);
    if (!result.ok) {
      const reason = result.reason === "too_many_attempts" ? "Too many attempts. Wait a few minutes and try again." : "That code is invalid or has expired. Request a new one.";
      return reply.code(401).send({ error: reason });
    }

    const passwordError = validatePasswordStrength(parsed.data.newPassword);
    if (passwordError) return reply.code(400).send({ error: passwordError });

    await setIdentityPassword(identity.id, await hashPassword(parsed.data.newPassword));
    for (const membership of await db.select({ id: users.id }).from(users).where(eq(users.identityId, identity.id))) {
      await revokeAllRefreshTokens("staff", membership.id);
    }
    return signInIdentity(reply, req, { ...identity }, undefined);
  });

  app.post("/change-password", async (req, reply) => {
    reply.header("Cache-Control", "no-store");
    try {
      await req.jwtVerify();
    } catch {
      return reply.code(401).send({ error: "authentication required" });
    }
    if (!isStaffClaims(req.user)) {
      return reply.code(401).send({ error: "staff session required" });
    }
    const claims = req.user;

    const parsed = changePasswordBody.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });

    const passwordError = validatePasswordStrength(parsed.data.newPassword);
    if (passwordError) return reply.code(400).send({ error: passwordError });

    const membershipId = claims.env === "sandbox" && claims.homeUserId ? claims.homeUserId : claims.userId;
    const [user] = await db.select().from(users).where(eq(users.id, membershipId)).limit(1);
    if (!user?.active) return reply.code(401).send({ error: "account inactive" });
    const identityId = user.identityId ?? (await db.transaction((tx) => ensureIdentityForMembership(user.id, tx)));
    const [identity] = identityId ? await db.select().from(identities).where(eq(identities.id, identityId)).limit(1) : [];
    if (!identity?.passwordHash || identity.status !== "active") return reply.code(401).send({ error: "account inactive" });
    if (!(await verifyPassword(parsed.data.currentPassword, identity.passwordHash))) {
      return reply.code(401).send({ error: "current password is incorrect" });
    }
    if (await verifyPassword(parsed.data.newPassword, identity.passwordHash)) {
      return reply.code(400).send({ error: "choose a password different from your current one" });
    }

    await setIdentityPassword(identity.id, await hashPassword(parsed.data.newPassword));
    return staffAuthResponse(app, reply, {
      id: user.id,
      orgId: user.orgId,
      role: user.role,
      name: user.name,
      email: user.email,
      mustChangePassword: false,
      identityId: identity.id,
    }, req, true);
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
    if (rotated.kind !== "ok" || rotated.subjectType !== "staff") {
      return reply.code(401).send({ error: "invalid refresh token" });
    }

    const [user] = await db.select().from(users).where(eq(users.id, rotated.subjectId)).limit(1);
    if (!user?.active) return reply.code(401).send({ error: "account inactive" });
    const [identity] = user.identityId ? await db.select().from(identities).where(eq(identities.id, user.identityId)).limit(1) : [];
    if (identity ? identity.status !== "active" : !user.passwordHash) return reply.code(401).send({ error: "account inactive" });

    const person = {
      id: user.id,
      orgId: user.orgId,
      role: user.role,
      name: user.name,
      email: user.email,
      mustChangePassword: user.mustChangePassword,
      identityId: user.identityId,
    };
    const sandbox = await chosenSandbox(person);
    const accessToken = signStaffAccessToken(app, person, WEB_STAFF_SESSION_SECONDS, sandbox);
    setSessionCookie(reply, accessToken);
    const environment = sandbox ? "sandbox" : "production";
    return {
      identityId: user.identityId,
      token: accessToken,
      accessToken,
      refreshToken: rotated.refreshToken,
      expiresIn: WEB_STAFF_SESSION_SECONDS,
      user: publicUser(person, environment, sandbox?.sandboxOrgId ?? user.orgId),
      orgId: sandbox?.sandboxOrgId ?? user.orgId,
      homeOrgId: user.orgId,
      mustChangePassword: Boolean(user.mustChangePassword),
      environment,
    };
  });

  app.post("/logout", async (req, reply) => {
    reply.header("Cache-Control", "no-store");
    const parsed = refreshBody.safeParse(req.body ?? {});
    if (parsed.success) await revokeRefreshToken(parsed.data.refreshToken);
    clearSessionCookie(reply);
    return { ok: true };
  });

  app.get("/me", async (req, reply) => {
    reply.header("Cache-Control", "no-store");
    try {
      await req.jwtVerify();
    } catch {
      return reply.code(401).send({ error: "unauthorized" });
    }
    if (!isStaffClaims(req.user)) {
      return reply.code(401).send({ error: "staff session required" });
    }
    const claims = req.user;
    const [row] = await db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        orgId: users.orgId,
        mustChangePassword: users.mustChangePassword,
        title: users.title,
        about: users.about,
        profilePictureUrl: users.profilePictureUrl,
      })
      .from(users)
      .where(eq(users.id, claims.userId))
      .limit(1);
    if (!row) return reply.code(401).send({ error: "unauthorized" });
    const environment = claims.env === "sandbox" ? "sandbox" : "production";
    return { ...publicUser(row, environment), homeOrgId: claims.homeOrgId ?? row.orgId };
  });
}
