// Branches (organization > branch). Foundation only: lists the branches the
// signed-in user may work in. The organization comes from the verified
// session, never from the request; branch ids are readable project ids.
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { and, eq, sql } from "drizzle-orm";
import { branches, db, orgs } from "@nnact/db";
import type { StaffJwtClaims } from "../../../../platform/auth/credentials.js";
import { verifiedClaims } from "../../../../platform/auth/authorization.js";
import { branchesForUser } from "../../../../platform/tenancy/branches-access.js";

import type { BranchDTO } from "../../../../platform/tenancy/branches-access.js";
export type { BranchDTO } from "../../../../platform/tenancy/branches-access.js";
export { branchesForUser } from "../../../../platform/tenancy/branches-access.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const createBranchSchema = z.object({
  name: z.string().trim().min(1).max(120),
});

export interface MyBranchesDTO {
  org: { id: string; name: string; shortName: string; publicId: string };
  branches: BranchDTO[];
  requestedBranchId: string | null;
  /** The branch this session works in. With one branch, it is that branch. */
  activeBranchId: string | null;
  /** Adding branches arrives with branch-scoped data; until then it is off. */
  canAddBranch: false;
}

export async function branchRoutes(app: FastifyInstance) {
  app.post("/branches", async (req, reply) => {
    const claims = (await verifiedClaims(req, reply)) as StaffJwtClaims | null;
    if (!claims || reply.sent) return;
    if (!UUID.test(claims.orgId)) return reply.code(401).send({ error: "sign in to create a branch" });

    const parsed = createBranchSchema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    const name = parsed.data.name;

    const result = await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${claims.orgId} || ':branch:' || lower(${name})))`);
      const [existing] = await tx
        .select({ id: branches.publicId, name: branches.name, isDefault: branches.isDefault })
        .from(branches)
        .where(and(eq(branches.orgId, claims.orgId), sql`lower(${branches.name}) = lower(${name})`))
        .limit(1);
      if (existing) return { created: false as const, branch: existing };

      const [created] = await tx
        .insert(branches)
        .values({
          orgId: claims.orgId,
          name,
          publicId: sql<string>`nnact_new_branch_public_id(${name})`,
          isDefault: false,
        })
        .returning({ id: branches.publicId, name: branches.name, isDefault: branches.isDefault });
      return { created: true as const, branch: created };
    });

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
      canAddBranch: false,
    };
    reply.header("cache-control", "no-store");
    return body;
  });
}
