import type { FastifyInstance, FastifyRequest } from "fastify";
import multipart from "@fastify/multipart";
import { resolveOrgId } from "../../../../platform/tenancy/org-context.js";
import { savePhoto, getPhotoFile, listJobPhotos } from "../db/job-media.js";
import { canAccessJob } from "../../../../platform/tenancy/job-access.js";
import { resolveBranchScope } from "../../../../platform/tenancy/branch-scope.js";
import { verifiedClaims } from "../../../../platform/auth/authorization.js";
import { resolveOrgIdWithQueryToken, verifiedClaimsForQueryToken } from "../../../../platform/auth/query-token.js";
import { createFixedWindowRateLimit, requestIpKey } from "../../../../platform/http/rate-limit.js";

interface PhotoParams {
  jobId: string;
}

interface PhotoIdParams {
  photoId: string;
}

function multipartMaxBytes(): number {
  const raw = process.env.NNPUPLOAD_MAX_BYTES;
  const n = raw == null ? NaN : Number(raw);
  if (!Number.isFinite(n) || n <= 0) return 25 * 1024 * 1024;
  return Math.min(n, 100 * 1024 * 1024);
}

const TOO_LARGE_CODE = /(BODY_TOO_LARGE|FILE_TOO_LARGE|TOO_LARGE)/;

function applyQueryTokenAuth(req: FastifyRequest): void {
  const token = (req.query as { token?: string } | undefined)?.token;
  if (!req.headers.authorization && typeof token === "string" && token) {
    req.headers.authorization = `Bearer ${token}`;
  }
}

const uploadRateLimit = createFixedWindowRateLimit({
  max: 60,
  windowMs: 60 * 60 * 1000,
  key: (request: FastifyRequest) => {
    const jobId = (request.params as { jobId?: string } | undefined)?.jobId ?? "unknown";
    return `${requestIpKey(request)}:${jobId}`;
  },
});

export async function photoRoutes(app: FastifyInstance) {
  await app.register(multipart, {
    limits: {
      files: 1,
      fileSize: multipartMaxBytes(),
      fields: 0,
    },
  });

  app.post<{ Params: PhotoParams }>(
    "/upload/:jobId",
    { preHandler: uploadRateLimit },
    async (req, reply) => {
      const orgId = await resolveOrgId(req);
      const claims = await verifiedClaims(req, reply);
      if (!claims || reply.sent) return;
      const scope = await resolveBranchScope(req, reply);
      if (!scope || reply.sent) return;
      const { jobId } = req.params;

      // Technicians may only attach evidence to jobs assigned to them; office
      // roles still require the job to exist inside the org.
      if (!(await canAccessJob(orgId, jobId, claims.role, claims.userId, scope))) {
        return reply.code(403).send({ error: "job not accessible to this user" });
      }

      try {
        const file = await req.file();
        if (!file) return reply.code(400).send({ error: "no file uploaded" });

        const record = await savePhoto(orgId, jobId, {
          stream: file.file,
          filenameHint: file.filename ?? null,
        });
        return reply.code(201).send(record);
      } catch (err: unknown) {
        const error = err as { statusCode?: number; code?: string; message?: string } | null;
        if (error && typeof error.statusCode === "number") {
          return reply.code(error.statusCode).send({ error: error.message ?? "error" });
        }
        if (error && typeof error.code === "string" && TOO_LARGE_CODE.test(error.code)) {
          return reply.code(413).send({ error: "photo exceeds file size limits" });
        }
        req.log.error({ err }, "savePhoto failed");
        return reply.code(500).send({ error: "internal error" });
      }
    },
  );

  app.get<{ Params: PhotoIdParams }>(
    "/:photoId/file",
    async (req, reply) => {
      applyQueryTokenAuth(req);
      const orgId = await resolveOrgIdWithQueryToken(app, req);
      const claims = await verifiedClaimsForQueryToken(app, req, reply);
      if (!claims || reply.sent) return;
      const scope = await resolveBranchScope(req, reply);
      if (!scope || reply.sent) return;

      const { photoId } = req.params;

      try {
        const result = await getPhotoFile(photoId, orgId);
        if (!result) return reply.code(404).send({ error: "photo not found" });
        if (!(await canAccessJob(orgId, result.record.jobId, claims.role, claims.userId, scope))) {
          return reply.code(404).send({ error: "photo not found" });
        }
        reply.header("Cache-Control", "private, max-age=300");
        return reply.type(result.record.contentType).send(result.buffer);
      } catch (err: unknown) {
        const error = err as { statusCode?: number; message?: string } | null;
        if (error && typeof error.statusCode === "number") {
          return reply.code(error.statusCode).send({ error: error.message ?? "error" });
        }
        req.log.error({ err }, "getPhotoFile failed");
        return reply.code(500).send({ error: "internal error" });
      }
    },
  );

  app.get<{ Params: PhotoParams }>(
    "/job/:jobId",
    async (req, reply) => {
      const orgId = await resolveOrgId(req);
      const claims = await verifiedClaims(req, reply);
      if (!claims || reply.sent) return;
      const scope = await resolveBranchScope(req, reply);
      if (!scope || reply.sent) return;
      const { jobId } = req.params;
      if (!(await canAccessJob(orgId, jobId, claims.role, claims.userId, scope))) {
        return reply.code(403).send({ error: "job not accessible to this user" });
      }
      return listJobPhotos(jobId, orgId);
    },
  );
}
