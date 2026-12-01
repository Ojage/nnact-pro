// Branches (organization > branch, ONB-03). The organization always comes
// from the verified session, never from the request; branch ids are readable
// public ids. Writes are owner-only (platform authorization guard).
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db, orgs } from "@nnact/db";
import type { StaffJwtClaims } from "../../../../platform/auth/credentials.js";
import { verifiedClaims } from "../../../../platform/auth/authorization.js";
import { branchesForUser } from "../../../../platform/tenancy/branches-access.js";
import {
  branchSummaries,
  changeBranchStaff,
  createBranch,
  getBranchDetail,
  listBranchDetails,
  updateBranch,
} from "../../application/branches.js";

import type { MyBranchesDTO } from "./branches.types.js";
export type { MyBranchesDTO } from "./branches.types.js";
export type { BranchDTO } from "../../../../platform/tenancy/branches-access.js";
export { branchesForUser } from "../../../../platform/tenancy/branches-access.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PUBLIC_ID = /^[a-z0-9][a-z0-9-]{0,63}$/;
const nullableText = (max: number) => z.string().trim().max(max).nullable().optional();

const fields = {
  code: nullableText(12),
  address: nullableText(300),
  city: nullableText(120),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  phone: nullableText(30),
  email: z.string().trim().email().max(320).nullable().optional().or(z.literal("").transform(() => null)),
  managerUserId: z.string().uuid().nullable().optional(),
  settings: z.record(z.string(), z.unknown()).optional(),
};

const createBranchSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    ...fields,
    staffUserIds: z.array(z.string().uuid()).max(500).optional(),
    status: z.enum(["active", "inactive"]).optional(),
  })
  .strict();

const updateBranchSchema = z
  .object({ name: z.string().trim().min(1).max(120).optional(), ...fields, status: z.enum(["active", "inactive"]).optional() })
  .strict();

const staffSchema = z
  .object({ add: z.array(z.string().uuid()).max(500).default([]), remove: z.array(z.string().uuid()).max(500).default([]) })
  .strict();

async function session(req: Parameters<typeof verifiedClaims>[0], reply: Parameters<typeof verifiedClaims>[1]) {
  const claims = (await verifiedClaims(req, reply)) as StaffJwtClaims | null;
  if (!claims || reply.sent) return null;
  if (!UUID.test(claims.orgId)) {
    await reply.code(401).send({ error: "sign in to use branches" });
    return null;
  }
  return { orgId: claims.orgId, userId: claims.userId, role: claims.role };
}

export async function branchRoutes(app: FastifyInstance) {
  app.get("/branches", async (req, reply) => {
    const actor = await session(req, reply);
    if (!actor) return;
    reply.header("cache-control", "no-store");
    return { branches: await listBranchDetails(actor) };
  });

  app.get("/branches/summary", async (req, reply) => {
    const actor = await session(req, reply);
    if (!actor) return;
    if (actor.role === "technician") return reply.code(403).send({ error: "Branch reports are for office staff." });
    reply.header("cache-control", "no-store");
    return { branches: await branchSummaries(actor) };
  });

  app.post("/branches", async (req, reply) => {
    const actor = await session(req, reply);
    if (!actor) return;
    const parsed = createBranchSchema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    const result = await createBranch(actor, parsed.data);
    if (!result.ok) return reply.code(result.code).send({ error: result.error, code: result.errorCode });
    return reply.code(result.created ? 201 : 200).send(result.branch);
  });

  app.get("/branches/me", async (req, reply) => {
    const claims = (await verifiedClaims(req, reply)) as StaffJwtClaims | null;
    if (!claims || reply.sent) return;
    if (!UUID.test(claims.orgId)) return reply.code(401).send({ error: "sign in to see your branches" });
    const [org] = await db
      .select({ id: orgs.id, name: orgs.name, shortName: orgs.shortName, publicId: orgs.publicId })
      .from(orgs)
      .where(eq(orgs.id, claims.orgId))
      .limit(1);
    if (!org) return reply.code(404).send({ error: "organization not found" });
    const list = await branchesForUser(claims.orgId, claims.userId, claims.role);
    const query = req.query as { branch?: unknown };
    const requestedBranchId = typeof query.branch === "string" && query.branch.trim() ? query.branch.trim() : null;
    const activeBranchId =
      (requestedBranchId && list.some((branch) => branch.id === requestedBranchId) ? requestedBranchId : null) ??
      list.find((branch) => branch.isDefault)?.id ??
      list[0]?.id ??
      null;
    const body: MyBranchesDTO = {
      org: { ...org, shortName: org.shortName?.trim() || org.name },
      branches: list,
      requestedBranchId,
      activeBranchId,
      canAddBranch: claims.role === "owner",
    };
    reply.header("cache-control", "no-store");
    return body;
  });

  app.get("/branches/:id", async (req, reply) => {
    const actor = await session(req, reply);
    if (!actor) return;
    const { id } = req.params as { id: string };
    if (!PUBLIC_ID.test(id)) return reply.code(404).send({ error: "branch not found" });
    const result = await getBranchDetail(actor, id);
    if (!result.ok) return reply.code(result.code).send({ error: result.error, code: result.errorCode });
    reply.header("cache-control", "no-store");
    return { branch: result.branch, staff: result.staff };
  });

  app.patch("/branches/:id", async (req, reply) => {
    const actor = await session(req, reply);
    if (!actor) return;
    const { id } = req.params as { id: string };
    if (!PUBLIC_ID.test(id)) return reply.code(404).send({ error: "branch not found" });
    const parsed = updateBranchSchema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    const result = await updateBranch(actor, id, parsed.data);
    if (!result.ok) return reply.code(result.code).send({ error: result.error, code: result.errorCode });
    return result.branch;
  });

  app.post("/branches/:id/staff", async (req, reply) => {
    const actor = await session(req, reply);
    if (!actor) return;
    const { id } = req.params as { id: string };
    if (!PUBLIC_ID.test(id)) return reply.code(404).send({ error: "branch not found" });
    const parsed = staffSchema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    const result = await changeBranchStaff(actor, id, parsed.data.add, parsed.data.remove);
    if (!result.ok) return reply.code(result.code).send({ error: result.error, code: result.errorCode });
    const detail = await getBranchDetail(actor, id);
    return detail.ok ? { branch: detail.branch, staff: detail.staff } : { ok: true };
  });
}
