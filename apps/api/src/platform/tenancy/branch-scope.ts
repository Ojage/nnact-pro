import type { FastifyReply, FastifyRequest } from "fastify";
import { and, eq } from "drizzle-orm";
import { branches, db, jobs } from "@nnact/db";
import { verifiedClaims } from "../auth/authorization.js";
import { branchesForUser } from "./branches-access.js";
import { resolveOrgId } from "./org-context.js";

export interface BranchScope {
  orgId: string;
  branchId: string;
  branchPublicId: string;
  branchName: string;
  userId: string;
  role: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DEV_BRANCH_ID = "00000000-0000-4000-8000-000000000001";
const DEV_BRANCH_PUBLIC_ID = "dev-main-branch";

export function requestedBranchFromQuery(req: FastifyRequest): string | null {
  const query = req.query as { branch?: unknown } | undefined;
  return typeof query?.branch === "string" && query.branch.trim() ? query.branch.trim() : null;
}

export async function defaultBranchIdForOrg(orgId: string): Promise<string> {
  const [row] = await db
    .select({ id: branches.id })
    .from(branches)
    .where(and(eq(branches.orgId, orgId), eq(branches.isDefault, true)))
    .limit(1);
  if (!row) throw new Error("organization has no default branch");
  return row.id;
}

export async function resolveBranchScope(
  req: FastifyRequest,
  reply: FastifyReply,
  requested: string | null = requestedBranchFromQuery(req),
): Promise<BranchScope | null> {
  const orgId = await resolveOrgId(req);
  const claims = await verifiedClaims(req, reply);
  if (!claims || reply.sent) return null;

  if (!UUID.test(orgId) || !UUID.test(claims.userId)) {
    if (process.env.NODE_ENV === "production") {
      await reply.code(401).send({ error: "sign in to use a branch" });
      return null;
    }
    if (requested && requested !== DEV_BRANCH_PUBLIC_ID) {
      await reply.code(403).send({ error: "branch is not available for this account" });
      return null;
    }
    return {
      orgId,
      branchId: DEV_BRANCH_ID,
      branchPublicId: DEV_BRANCH_PUBLIC_ID,
      branchName: "Main Branch",
      userId: claims.userId,
      role: claims.role,
    };
  }

  const available = await branchesForUser(orgId, claims.userId, claims.role);
  const publicId =
    requested ?? available.find((branch) => branch.isDefault)?.id ?? available[0]?.id ?? null;
  if (!publicId) {
    await reply.code(403).send({ error: "no branch is available for this account" });
    return null;
  }
  if (requested && !available.some((branch) => branch.id === publicId)) {
    await reply.code(403).send({ error: "branch is not available for this account" });
    return null;
  }

  const [row] = await db
    .select({ id: branches.id, publicId: branches.publicId, name: branches.name })
    .from(branches)
    .where(and(eq(branches.orgId, orgId), eq(branches.publicId, publicId)))
    .limit(1);
  if (!row) {
    await reply.code(403).send({ error: "branch is not available for this account" });
    return null;
  }

  return {
    orgId,
    branchId: row.id,
    branchPublicId: row.publicId,
    branchName: row.name,
    userId: claims.userId,
    role: claims.role,
  };
}

export function branchJobWhere(scope: BranchScope) {
  return and(eq(jobs.orgId, scope.orgId), eq(jobs.branchId, scope.branchId));
}

export function jobsInBranchSubquery(scope: BranchScope) {
  return db.select({ id: jobs.id }).from(jobs).where(branchJobWhere(scope));
}
