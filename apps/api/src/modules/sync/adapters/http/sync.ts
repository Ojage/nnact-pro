// Offline sync routes (docs/adr/0060-sync-protocol-v2.md).
//   POST /sync                          push ops (v1 envelope; v2 with protocolVersion 2 or context)
//   GET  /sync/pull                     one page of a bucket (snapshot, then change feed)
//   GET  /sync/events                   SSE wake-ups: "something changed, pull now"
//   GET  /sync/conflicts                review items for owners and dispatchers
//   POST /sync/conflicts/:id/resolve    keep the server version or apply the client's
//   POST /sync/devices/health           device health beacon (tenant's own server only)
//   GET  /sync/devices                  devices and their sync health, for owners
// The organization, branch, environment and role always come from the verified
// session; values a client sends are hints that must match it.
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { sql } from "drizzle-orm";

import { db } from "@nnact/db";
import { SYNC_POLICY, decodeSyncCursor, formatSyncBucket, parseSyncBucket } from "@nnact/shared";
import type { SyncResolvedScopeDTO } from "@nnact/shared";
import { resolveBranchScope, requestedBranchFromQuery } from "../../../../platform/tenancy/branch-scope.js";
import { branchesForUser } from "../../../../platform/tenancy/branches-access.js";
import { resolveOrgId } from "../../../../platform/tenancy/org-context.js";
import { orgEnvironment } from "../../../../platform/environment/environment.js";
import { applyOps } from "../../application/executor.js";
import { pushOps } from "../../application/push.js";
import { CursorExpiredError, pullBucket } from "../../application/pull.js";
import type { ResolvedBucket } from "../../application/pull.js";
import { listConflicts, resolveConflict } from "../../application/conflicts.js";
import { listDevices, recordDeviceHealth, touchDevice } from "../../application/devices.js";
import { executeRows } from "../../application/executor.js";
import {
  roleCanSyncOperation,
  verifiedClaims,
  type UserRole,
} from "../../../../platform/auth/authorization.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DEVICE_ID = z.string().trim().min(1).max(120).regex(/^[A-Za-z0-9._:-]+$/);

const CONTEXT_Z = z
  .object({
    orgId: z.string().uuid().optional(),
    branchPublicId: z.string().trim().min(1).max(120).optional(),
    branchName: z.string().trim().min(1).max(120).optional(),
    deviceId: z.string().trim().min(1).max(120).optional(),
    actorId: z.string().trim().min(1).max(120).optional(),
    businessDate: z.string().trim().min(1).max(40).optional(),
    schema: z.number().int().positive().optional(),
    environment: z.enum(["production", "sandbox"]).optional(),
  })
  .strict();

const TABLE_Z = z.enum(["jobs", "line_items", "invoices", "appointments", "customers", "estimates", "payments"]);

const REQUEST_Z = z.object({
  ops: z
    .array(
      z
        .object({
          opId: z.string().min(1).max(64),
          type: z.enum(["create", "update", "delete"]),
          table: TABLE_Z,
          entityId: z.string().uuid(),
          baseVersion: z.number().int().positive().optional(),
          payload: z.record(z.string(), z.unknown()),
          // v2 provenance; hints only, never authority.
          deviceId: z.string().trim().min(1).max(120).optional(),
          businessDate: z.string().trim().min(1).max(40).optional(),
          hlc: z.string().trim().min(1).max(64).optional(),
          dependsOn: z.array(z.string().min(1).max(64)).max(50).optional(),
          baseValues: z.record(z.string(), z.unknown()).optional(),
        })
        .strict(),
    )
    .min(1)
    .max(SYNC_POLICY.maxBatchOps),
  protocolVersion: z.literal(2).optional(),
  context: CONTEXT_Z.optional(),
}).strict();

const PULL_Z = z.object({
  bucket: z.string().trim().min(1).max(120),
  after: z.string().trim().max(80).optional(),
  limit: z.coerce.number().int().min(1).max(SYNC_POLICY.pullPageMax).optional(),
  deviceId: DEVICE_ID.optional(),
});

const HEALTH_Z = z
  .object({
    deviceId: DEVICE_ID,
    platform: z.string().trim().max(40).optional(),
    appVersion: z.string().trim().max(40).optional(),
    pendingOps: z.number().int().min(0).max(1_000_000),
    oldestPendingAt: z.string().datetime().nullable().optional(),
    deadLetterOps: z.number().int().min(0).max(1_000_000),
    conflictOps: z.number().int().min(0).max(1_000_000),
  })
  .strict();

const RESOLVE_Z = z
  .object({
    decision: z.enum(["keep_server", "apply_client"]),
    fields: z.array(z.string().min(1).max(64)).max(100).optional(),
    note: z.string().trim().max(1000).optional(),
  })
  .strict();

const REVIEWER_ROLES = new Set(["owner", "dispatcher"]);

/** Branch ids (internal) the user may see; null means every branch. */
async function visibleBranchIds(orgId: string, userId: string, role: string): Promise<string[] | null> {
  if (role === "owner") return null;
  if (!UUID.test(orgId) || !UUID.test(userId)) return [];
  const list = await branchesForUser(orgId, userId, role);
  if (!list.length) return [];
  const publicIds = sql.join(list.map((branch) => sql`${branch.id}`), sql`, `);
  const rows = await executeRows(db, sql`SELECT id FROM branches WHERE org_id = ${orgId} AND public_id IN (${publicIds})`);
  return rows.map((row) => String(row.id));
}

async function resolveBucket(
  req: FastifyRequest,
  reply: FastifyReply,
  raw: string,
  claims: { orgId: string; userId: string; role: string },
): Promise<ResolvedBucket | null> {
  const bucket = parseSyncBucket(raw);
  if (!bucket) {
    await reply.code(400).send({ error: "unknown bucket", code: "SYNC_BUCKET_INVALID" });
    return null;
  }
  const label = formatSyncBucket(bucket);
  if (bucket.kind === "tech") {
    if (bucket.userId !== claims.userId.toLowerCase()) {
      await reply.code(403).send({ error: "a device may only pull its own technician route", code: "SYNC_BUCKET_FORBIDDEN" });
      return null;
    }
    const branchIds = (await visibleBranchIds(claims.orgId, claims.userId, "technician")) ?? [];
    return { kind: "tech", label, userId: bucket.userId, branchIds };
  }
  if (claims.role === "technician") {
    await reply.code(403).send({ error: "technicians pull their own route, not a whole branch", code: "SYNC_BUCKET_FORBIDDEN" });
    return null;
  }
  const scope = await resolveBranchScope(req, reply, bucket.branchPublicId);
  if (!scope || reply.sent) return null;
  return { kind: "branch", label, branchId: scope.branchId };
}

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
    const environment = await orgEnvironment(orgId);
    if (parsed.data.context?.environment && parsed.data.context.environment !== environment) {
      // A device must never upload sandbox work into production, or the reverse.
      return reply.code(409).send({
        error: `these changes were made in the ${parsed.data.context.environment} environment, but this session is ${environment}`,
        code: "SYNC_ENVIRONMENT_MISMATCH",
      });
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

    const actor = { role, userId: claims.userId, branchId: scope.branchId };
    const v2 = parsed.data.protocolVersion === 2 || Boolean(parsed.data.context);
    if (!v2) {
      const v1Ops = parsed.data.ops.map(({ opId, type, table, entityId, baseVersion, payload }) => ({
        opId, type, table, entityId, baseVersion, payload,
      }));
      return { results: await applyOps(db, orgId, v1Ops, actor) };
    }

    const deviceId = parsed.data.context?.deviceId ?? null;
    const resolved: SyncResolvedScopeDTO = {
      orgId: scope.orgId,
      branchId: scope.branchId,
      branchPublicId: scope.branchPublicId,
      branchName: scope.branchName,
      deviceId,
      actorId: claims.userId,
    };
    const results = await pushOps(db, { orgId, actor, deviceId, scope: resolved }, parsed.data.ops);
    if (deviceId && UUID.test(orgId)) {
      await touchDevice(db, { orgId, deviceId, userId: claims.userId, kind: "push" }).catch(() => undefined);
    }
    return { results, protocolVersion: 2, scope: resolved, environment };
  });

  app.get("/sync/pull", async (req, reply) => {
    const claims = await verifiedClaims(req, reply);
    if (!claims || reply.sent) return;
    if (!UUID.test(claims.orgId)) return reply.code(401).send({ error: "sign in to sync" });
    const parsed = PULL_Z.safeParse(req.query);
    if (!parsed.success) return reply.code(400).send({ error: "bad request", issues: parsed.error.issues.slice(0, 5) });
    const after = parsed.data.after ? decodeSyncCursor(parsed.data.after) : null;
    if (parsed.data.after && !after) return reply.code(400).send({ error: "invalid cursor", code: "SYNC_CURSOR_INVALID" });

    const bucket = await resolveBucket(req, reply, parsed.data.bucket, claims);
    if (!bucket || reply.sent) return;
    reply.header("cache-control", "no-store");
    try {
      const page = await pullBucket(db, {
        orgId: claims.orgId,
        environment: await orgEnvironment(claims.orgId),
        bucket,
        after,
        limit: parsed.data.limit ?? SYNC_POLICY.pullPageDefault,
      });
      if (parsed.data.deviceId) {
        await touchDevice(db, {
          orgId: claims.orgId,
          deviceId: parsed.data.deviceId,
          userId: claims.userId,
          kind: "pull",
          bucket: bucket.label,
          cursor: parsed.data.after ?? "",
        }).catch(() => undefined);
      }
      return page;
    } catch (error) {
      if (error instanceof CursorExpiredError) {
        return reply.code(410).send({ error: error.message, code: "SYNC_CURSOR_EXPIRED" });
      }
      throw error;
    }
  });

  app.get("/sync/events", async (req, reply) => {
    const claims = await verifiedClaims(req, reply);
    if (!claims || reply.sent) return;
    if (!UUID.test(claims.orgId)) return reply.code(401).send({ error: "sign in to sync" });
    const orgId = claims.orgId;
    const head = async () => {
      const [row] = await executeRows(
        db,
        sql`SELECT tx_id, seq FROM sync_changes WHERE org_id = ${orgId} ORDER BY tx_id DESC, seq DESC LIMIT 1`,
      );
      return row ? `${row.tx_id}.${row.seq}` : "0.0";
    };
    reply.hijack();
    const raw = reply.raw;
    raw.writeHead(200, {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-store",
      connection: "keep-alive",
      "x-accel-buffering": "no",
    });
    raw.write("retry: 5000\n\n");
    let last = await head().catch(() => "0.0");
    raw.write(`event: ready\ndata: ${JSON.stringify({ head: last })}\n\n`);
    let closed = false;
    const timer = setInterval(() => {
      void head()
        .then((current) => {
          if (closed) return;
          if (current !== last) {
            last = current;
            // A wake-up only: the client pulls its buckets. Missing one loses nothing.
            raw.write(`event: changed\ndata: ${JSON.stringify({ head: current })}\n\n`);
          } else {
            raw.write(": keep-alive\n\n");
          }
        })
        .catch(() => undefined);
    }, 5_000);
    req.raw.on("close", () => {
      closed = true;
      clearInterval(timer);
    });
  });

  app.get("/sync/conflicts", async (req, reply) => {
    const claims = await verifiedClaims(req, reply);
    if (!claims || reply.sent) return;
    if (!REVIEWER_ROLES.has(claims.role)) return reply.code(403).send({ error: "only owners and dispatchers review sync conflicts" });
    if (!UUID.test(claims.orgId)) return reply.code(401).send({ error: "sign in to review conflicts" });
    const query = req.query as { status?: unknown; limit?: unknown };
    const status = query.status === "resolved" || query.status === "dismissed" || query.status === "all" ? query.status : "open";
    const limit = Math.min(200, Math.max(1, Number(query.limit) || 50));
    reply.header("cache-control", "no-store");
    return {
      conflicts: await listConflicts(db, {
        orgId: claims.orgId,
        branchIds: await visibleBranchIds(claims.orgId, claims.userId, claims.role),
        status,
        limit,
      }),
    };
  });

  app.post("/sync/conflicts/:id/resolve", async (req, reply) => {
    const claims = await verifiedClaims(req, reply);
    if (!claims || reply.sent) return;
    if (!REVIEWER_ROLES.has(claims.role)) return reply.code(403).send({ error: "only owners and dispatchers resolve sync conflicts" });
    const { id } = req.params as { id: string };
    if (!UUID.test(id) || !UUID.test(claims.orgId)) return reply.code(404).send({ error: "conflict not found" });
    const parsed = RESOLVE_Z.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: "bad request", issues: parsed.error.issues.slice(0, 5) });
    const result = await resolveConflict(db, {
      orgId: claims.orgId,
      conflictId: id,
      decision: parsed.data.decision,
      fields: parsed.data.fields,
      note: parsed.data.note,
      resolver: { role: claims.role as UserRole, userId: claims.userId },
      branchIds: await visibleBranchIds(claims.orgId, claims.userId, claims.role),
    });
    if (!result.ok) return reply.code(result.code).send({ error: result.error });
    return { ok: true, version: result.version };
  });

  app.post("/sync/devices/health", async (req, reply) => {
    const claims = await verifiedClaims(req, reply);
    if (!claims || reply.sent) return;
    if (!UUID.test(claims.orgId)) return reply.code(401).send({ error: "sign in to sync" });
    const parsed = HEALTH_Z.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: "bad request", issues: parsed.error.issues.slice(0, 5) });
    await recordDeviceHealth(db, { ...parsed.data, orgId: claims.orgId, userId: claims.userId });
    return reply.code(204).send();
  });

  app.get("/sync/devices", async (req, reply) => {
    const claims = await verifiedClaims(req, reply);
    if (!claims || reply.sent) return;
    if (claims.role !== "owner") return reply.code(403).send({ error: "only owners see device health" });
    if (!UUID.test(claims.orgId)) return reply.code(401).send({ error: "sign in to see devices" });
    reply.header("cache-control", "no-store");
    return { devices: await listDevices(db, claims.orgId) };
  });
}
