import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { and, eq, sql } from "drizzle-orm";
import { db, orgs, users } from "@nnact/db";
import { validatePasswordStrength } from "@nnact/shared";
import {
  hashPassword,
  verifyPassword,
  isStaffClaims,
  type StaffJwtClaims,
} from "../../../../platform/auth/credentials.js";
import { createFixedWindowRateLimit, requestIpKey } from "../../../../platform/http/rate-limit.js";
import { publicRegistrationEnabled } from "../../../../platform/config/runtime-security.js";
import { clearSessionCookie, setSessionCookie } from "../../../../platform/auth/session-cookie.js";
import {
  ACCESS_TOKEN_TTL_SECONDS,
  issueRefreshToken,
  revokeAllRefreshTokens,
  revokeRefreshToken,
  rotateRefreshToken,
} from "../../../../platform/auth/refresh-tokens.js";
import { normalizePhone } from "../../../communications/index.js";
import { requestOtp, verifyOtp } from "../../../communications/index.js";
import { isSmsConfigured } from "../../../communications/index.js";

const registerBody = z.object({
  orgName: z.string().trim().min(1).max(200),
  name: z.string().trim().min(1).max(200),
  email: z.string().trim().email().max(320),
  password: z.string().min(12).max(128),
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

const WEB_STAFF_SESSION_SECONDS = 12 * 60 * 60;

function signStaffAccessToken(
  app: FastifyInstance,
  user: {
    id: string;
    orgId: string;
    role: string;
    name: string;
    email: string;
    mustChangePassword?: boolean;
  },
  expiresInSeconds: number = ACCESS_TOKEN_TTL_SECONDS,
) {
  return app.jwt.sign(
    {
      aud: "staff",
      userId: user.id,
      orgId: user.orgId,
      role: user.role,
      name: user.name,
      email: user.email,
      mustChangePassword: Boolean(user.mustChangePassword),
    } satisfies StaffJwtClaims,
    { expiresIn: expiresInSeconds },
  );
}

function publicUser(user: {
  id: string;
  name: string;
  email: string;
  role: string;
  orgId: string;
  mustChangePassword?: boolean;
  title?: string | null;
  about?: string | null;
  profilePictureUrl?: string | null;
}) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    orgId: user.orgId,
    mustChangePassword: Boolean(user.mustChangePassword),
    title: user.title ?? null,
    about: user.about ?? null,
    profilePictureUrl: user.profilePictureUrl ?? null,
  };
}

async function staffAuthResponse(
  app: FastifyInstance,
  reply: FastifyReply,
  user: {
    id: string;
    orgId: string;
    role: string;
    name: string;
    email: string;
    mustChangePassword?: boolean;
  },
  req: FastifyRequest,
  setCookie: boolean,
) {
  const sessionSeconds = setCookie ? WEB_STAFF_SESSION_SECONDS : ACCESS_TOKEN_TTL_SECONDS;
  const accessToken = signStaffAccessToken(app, user, sessionSeconds);
  const refresh = await issueRefreshToken({
    subjectType: "staff",
    subjectId: user.id,
    userAgent: req.headers["user-agent"] ?? null,
    ipAddress: requestIpKey(req),
  });
  if (setCookie) setSessionCookie(reply, accessToken);
  return {
    token: accessToken,
    accessToken,
    refreshToken: refresh.token,
    expiresIn: sessionSeconds,
    user: publicUser(user),
    orgId: user.orgId,
    mustChangePassword: Boolean(user.mustChangePassword),
  };
}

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
      if (existing) return { conflict: true as const };

      const [org] = await tx.insert(orgs).values({ name: orgName }).returning();
      const [user] = await tx
        .insert(users)
        .values({
          orgId: org.id,
          email,
          name,
          role: "owner",
          passwordHash: await hashPassword(password),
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

  app.post("/login", { preHandler: loginRateLimit }, async (req, reply) => {
    reply.header("Cache-Control", "no-store");
    const parsed = loginBody.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    const email = parsed.data.email?.trim().toLowerCase();
    const phone = parsed.data.phone ? normalizePhone(parsed.data.phone) : undefined;

    let user;
    if (phone) {
      [user] = await db.select().from(users).where(eq(users.phone, phone)).limit(1);
    } else {
      const lookupEmail = email!;
      [user] = await db.select().from(users).where(eq(users.email, lookupEmail)).limit(1);
    }
    if (!user || !user.active || !user.passwordHash || !(await verifyPassword(parsed.data.password, user.passwordHash))) {
      return reply.code(401).send({ error: "The email, phone, or code doesn't match our records." });
    }

    return staffAuthResponse(app, reply, {
      id: user.id,
      orgId: user.orgId,
      role: user.role,
      name: user.name,
      email: user.email,
      mustChangePassword: user.mustChangePassword,
    }, req, true);
  });

  app.post("/otp/request", { preHandler: loginRateLimit }, async (req, reply) => {
    reply.header("Cache-Control", "no-store");
    if (!(await isSmsConfigured())) {
      return reply.code(503).send({ error: "We couldn't send a code right now. Please try again shortly.", hint: "configure the SMS provider in the owner dashboard" });
    }
    const parsed = otpRequestBody.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    const phone = normalizePhone(parsed.data.phone);

    const [user] = await db.select({ id: users.id, phone: users.phone }).from(users).where(eq(users.phone, phone)).limit(1);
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

    const [user] = await db.select().from(users).where(eq(users.phone, phone)).limit(1);
    if (!user?.active) return reply.code(401).send({ error: "The email, phone, or code doesn't match our records." });

    const result = await verifyOtp(phone, parsed.data.code, "login");
    if (!result.ok) {
      const reason = result.reason === "too_many_attempts" ? "Too many attempts. Wait a few minutes and try again." : "That code is invalid or has expired. Request a new one.";
      return reply.code(401).send({ error: reason });
    }

    await db.update(users).set({ phoneVerifiedAt: new Date() }).where(eq(users.id, user.id));

    return staffAuthResponse(app, reply, {
      id: user.id,
      orgId: user.orgId,
      role: user.role,
      name: user.name,
      email: user.email,
      mustChangePassword: user.mustChangePassword,
    }, req, true);
  });

  app.post("/password-reset/request", { preHandler: passwordResetRequestRateLimit }, async (req, reply) => {
    reply.header("Cache-Control", "no-store");
    const parsed = passwordResetRequestBody.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });

    const email = parsed.data.email?.trim().toLowerCase();
    const phone = parsed.data.phone ? normalizePhone(parsed.data.phone) : undefined;

    const [user] = email
      ? await db.select({ id: users.id, active: users.active, email: users.email, phone: users.phone }).from(users).where(eq(users.email, email)).limit(1)
      : await db.select({ id: users.id, active: users.active, email: users.email, phone: users.phone }).from(users).where(eq(users.phone, phone!)).limit(1);

    // Do not reveal whether the email/phone is registered.
    let devCode: string | undefined;
    if (user?.active) {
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

    const [user] = email
      ? await db.select().from(users).where(eq(users.email, email)).limit(1)
      : await db.select().from(users).where(eq(users.phone, phone!)).limit(1);
    if (!user?.active) return reply.code(401).send({ error: "The email, phone, or code doesn't match our records." });

    const channel: "email" | "phone" = email ? "email" : "phone";
    const result = await verifyOtp(email ?? phone!, parsed.data.code, "password_reset", channel);
    if (!result.ok) {
      const reason = result.reason === "too_many_attempts" ? "Too many attempts. Wait a few minutes and try again." : "That code is invalid or has expired. Request a new one.";
      return reply.code(401).send({ error: reason });
    }

    const passwordError = validatePasswordStrength(parsed.data.newPassword);
    if (passwordError) return reply.code(400).send({ error: passwordError });

    const [updated] = await db
      .update(users)
      .set({ passwordHash: await hashPassword(parsed.data.newPassword), mustChangePassword: false })
      .where(eq(users.id, user.id))
      .returning();

    await revokeAllRefreshTokens("staff", user.id);

    return staffAuthResponse(app, reply, {
      id: updated.id,
      orgId: updated.orgId,
      role: updated.role,
      name: updated.name,
      email: updated.email,
      mustChangePassword: false,
    }, req, true);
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

    const [user] = await db.select().from(users).where(eq(users.id, claims.userId)).limit(1);
    if (!user?.active || !user.passwordHash) return reply.code(401).send({ error: "account inactive" });
    if (!(await verifyPassword(parsed.data.currentPassword, user.passwordHash))) {
      return reply.code(401).send({ error: "current password is incorrect" });
    }
    if (await verifyPassword(parsed.data.newPassword, user.passwordHash)) {
      return reply.code(400).send({ error: "choose a password different from your current one" });
    }

    const [updated] = await db
      .update(users)
      .set({
        passwordHash: await hashPassword(parsed.data.newPassword),
        mustChangePassword: false,
      })
      .where(eq(users.id, user.id))
      .returning();

    return staffAuthResponse(app, reply, {
      id: updated.id,
      orgId: updated.orgId,
      role: updated.role,
      name: updated.name,
      email: updated.email,
      mustChangePassword: false,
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
    if (!user?.active || !user.passwordHash) return reply.code(401).send({ error: "account inactive" });

    const accessToken = signStaffAccessToken(app, {
      id: user.id,
      orgId: user.orgId,
      role: user.role,
      name: user.name,
      email: user.email,
      mustChangePassword: user.mustChangePassword,
    }, WEB_STAFF_SESSION_SECONDS);
    setSessionCookie(reply, accessToken);
    return {
      token: accessToken,
      accessToken,
      refreshToken: rotated.refreshToken,
      expiresIn: WEB_STAFF_SESSION_SECONDS,
      user: publicUser({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        orgId: user.orgId,
        mustChangePassword: user.mustChangePassword,
      }),
      orgId: user.orgId,
      mustChangePassword: Boolean(user.mustChangePassword),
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
    return publicUser(row);
  });
}
