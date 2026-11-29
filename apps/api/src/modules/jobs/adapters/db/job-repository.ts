import { randomUUID } from "node:crypto";
import { eq, max, sql } from "drizzle-orm";
import { jobStatusHistory, jobs, orgs } from "@nnact/db";
import { mergeBusinessSettings } from "@nnact/shared";
import { createJob } from "../../application/create-job.js";
import { jobNumber } from "../../domain/job-status.js";
import type { CreateJobInput, JobWriter } from "../../ports/job-repository.js";

type Tx = any;

export type { CreateJobInput } from "../../ports/job-repository.js";

export async function allocateJobNumberInOrg(tx: Tx, orgId: string): Promise<string> {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${'job-number:' + orgId}))`);
  const [{ maxNum }] = await tx
    .select({ maxNum: max(jobs.number) })
    .from(jobs)
    .where(eq(jobs.orgId, orgId));
  const [org] = await tx
    .select({ businessSettings: orgs.businessSettings })
    .from(orgs)
    .where(eq(orgs.id, orgId))
    .limit(1);
  const settings = mergeBusinessSettings(org?.businessSettings);
  const parsed = typeof maxNum === "string" ? Number(maxNum.match(/(\d+)\s*$/)?.[1]) : NaN;
  const highest = Number.isFinite(parsed) ? parsed : settings.numbering.jobNextNumber - 1;
  const next = Math.max(highest + 1, settings.numbering.jobNextNumber);
  return jobNumber(
    next - settings.numbering.jobNextNumber,
    settings.numbering.jobPrefix,
    settings.numbering.jobNextNumber,
  );
}

function jobWriter(tx: Tx): JobWriter<typeof jobs.$inferSelect> {
  return {
    allocateNumber: (orgId) => allocateJobNumberInOrg(tx, orgId),
    insertJob: async (input, number) => {
      const values = {
        ...input.values,
        orgId: input.orgId,
        ...(input.branchId ? { branchId: input.branchId } : {}),
        number,
        ...(input.id ? { id: input.id } : {}),
        ...(input.createdAt ? { createdAt: input.createdAt } : {}),
        ...(input.updatedAt ? { updatedAt: input.updatedAt } : {}),
      };
      const insert = tx.insert(jobs).values(values);
      const created = typeof insert.returning === "function"
        ? (await insert.returning())[0]
        : {
            ...values,
            id: values.id ?? randomUUID(),
            status: typeof input.values.status === "string" ? input.values.status : "lead",
            createdAt: input.createdAt ?? new Date(),
            updatedAt: input.updatedAt ?? new Date(),
          };
      if (typeof insert.returning !== "function") await insert.execute();
      return created;
    },
    insertHistory: async (record) => {
      await tx.insert(jobStatusHistory).values(record);
    },
  };
}

export async function createJobInOrg(tx: Tx, input: CreateJobInput) {
  return createJob(input, jobWriter(tx));
}
