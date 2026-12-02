import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { eq, desc, sql } from "drizzle-orm";
import { db, reviews } from "@nnact/db";
import { resolveOrgId } from "../../../../platform/tenancy/org-context.js";
import { canAccessJob } from "../../../../platform/tenancy/job-access.js";
import { resolveBranchScope } from "../../../../platform/tenancy/branch-scope.js";

const createBody = z.object({
  jobId: z.string().uuid(),
  rating: z.number().int().min(1).max(5),
  comment: z.string().optional(),
});

export async function reviewRoutes(app: FastifyInstance) {
  app.get("/", async (req) => {
    const orgId = await resolveOrgId(req);
    const rows = await db.select().from(reviews).where(eq(reviews.orgId, orgId)).orderBy(desc(reviews.createdAt));
    const [agg] = await db
      .select({ avg: sql<number>`coalesce(avg(rating),0)::float`, count: sql<number>`count(*)::int` })
      .from(reviews)
      .where(eq(reviews.orgId, orgId));
    return { reviews: rows, average: agg.avg, count: agg.count };
  });

  app.post("/", async (req, reply) => {
    const orgId = await resolveOrgId(req);
    const scope = await resolveBranchScope(req, reply);
    if (!scope || reply.sent) return;
    const parsed = createBody.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    if (!(await canAccessJob(orgId, parsed.data.jobId, scope.role, scope.userId, scope))) {
      return reply.code(404).send({ error: "job not found" });
    }
    const [row] = await db.insert(reviews).values({ orgId, ...parsed.data }).returning();
    return reply.code(201).send(row);
  });
}
