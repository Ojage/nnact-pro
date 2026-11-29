import { randomUUID } from "node:crypto";
import { jobNumber } from "../domain/job-status.js";
import type { CreateJobInput, JobRecord, JobWriter } from "../ports/job-repository.js";

export async function createJob<Row extends JobRecord>(input: CreateJobInput, writer: JobWriter<Row>): Promise<Row> {
  const number = input.number === undefined ? await writer.allocateNumber(input.orgId) : input.number;
  const job = await writer.insertJob(input, number);
  await writer.insertHistory({
    orgId: input.orgId,
    jobId: job.id,
    fromStatus: null,
    toStatus: job.status,
    changedBy: input.actorUserId,
    reason: input.reason ?? "job created",
  });
  return job;
}

export function fallbackJobId(input: CreateJobInput): string {
  return input.id ?? randomUUID();
}
