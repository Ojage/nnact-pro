import type { FastifyInstance } from "fastify";
import { z } from "zod";

import { db } from "@nnact/db";
import type { SyncResolvedScopeDTO } from "@nnact/shared";
import { resolveBranchScope, requestedBranchFromQuery } from "../../../../platform/tenancy/branch-scope.js";
import { resolveOrgId } from "../../../../platform/tenancy/org-context.js";
import { applyOps } from "../../application/executor.js";
import {
  roleCanSyncOperation,
  verifiedClaims,
  type UserRole,
} from "../../../../platform/auth/authorization.js";

const CONTEXT_Z = z
  .object({
    orgId: z.string().uuid().optional(),
    branchPublicId: z.string().trim().min(1).max(120).optional(),
    branchName: z.string().trim().min(1).max(120).optional(),
    deviceId: z.string().trim().min(1).max(120).optional(),
    actorId: z.string().trim().min(1).max(120).optional(),
    businessDate: z.string().trim().min(1).max(40).optional(),
    schema: z.number().int().positive().optional(),
  })
  .strict();

const REQUEST_Z = z.object({
  ops: z
    .array(
      z
        .object({
          opId: z.string().min(1).max(64),
          type: z.enum(["create", "update", "delete"]),
          table: z.enum([
            "jobs",
            "line_items",
            "invoices",
            "appointments",
            "customers",
            "estimates",
            "payments",
          ]),
          entityId: z.string().uuid(),
          baseVersion: z.number().int().positive().optional(),
          payload: z.record(z.string(), z.unknown()),
        })
        .strict(),
    )
    .min(1)
    .max(500),
  protocolVersion: z.literal(2).optional(),
  context: CONTEXT_Z.optional(),
}).strict();

export async function syncRoutes(app: FastifyInstance) {
  app.post("/sync", async (req, reply) => {
    const orgId = await resolveOrgId(req);
    const claims = await verifiedClaims(req, reply);
    if (!claims || reply.sent) return;

    const parsed = REQUEST_Z.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: "bad request",
        issues: parsed.error.issues.slice(0, 10),
      });
    }

    if (parsed.data.context?.orgId && parsed.data.context.orgId !== orgId) {
      return reply.code(403).send({ error: "sync context organization does not match the session" });
    }

    const role = claims.role as UserRole;
    const denied = parsed.data.ops.filter((operation) => !roleCanSyncOperation(role, operation));
    if (denied.length) {
      return reply.code(403).send({
        error: "one or more offline operations are not permitted for this role",
        denied: denied.map(({ opId, table, type }) => ({ opId, table, type })),
      });
    }

    const scope = await resolveBranchScope(
      req,
      reply,
      parsed.data.context?.branchPublicId ?? requestedBranchFromQuery(req),
    );
    if (!scope || reply.sent) return;

    const results = await applyOps(db, orgId, parsed.data.ops, {
      role,
      userId: claims.userId,
      branchId: scope.branchId,
    });

    const v2 = parsed.data.protocolVersion === 2 || Boolean(parsed.data.context);
    if (!v2) return { results };

    const resolved: SyncResolvedScopeDTO = {
      orgId: scope.orgId,
      branchId: scope.branchId,
      branchPublicId: scope.branchPublicId,
      branchName: scope.branchName,
      deviceId: parsed.data.context?.deviceId ?? null,
      actorId: parsed.data.context?.actorId ?? claims.userId,
    };
    return {
      results: results.map((result) => ({
        ...result,
        status: result.ok ? "accepted" : "rejected",
        scope: resolved,
      })),
      protocolVersion: 2,
      scope: resolved,
    };
  });
}
