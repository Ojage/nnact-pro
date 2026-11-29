export interface CreateJobInput {
  orgId: string;
  branchId?: string;
  actorUserId: string;
  reason?: string;
  id?: string;
  number?: string | null;
  createdAt?: Date;
  updatedAt?: Date;
  values: Record<string, unknown> & { customerId: string; title: string };
}

export interface JobRecord {
  id: string;
  orgId: string;
  branchId: string | null;
  number: string | null;
  customerId: string;
  title: string;
  status: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface JobHistoryRecord {
  orgId: string;
  jobId: string;
  fromStatus: string | null;
  toStatus: string;
  changedBy: string;
  reason: string | null;
}

/** Storage for job creation; `Row` lets an adapter return its full row type. */
export interface JobWriter<Row extends JobRecord = JobRecord> {
  allocateNumber(orgId: string): Promise<string>;
  insertJob(input: CreateJobInput, number: string | null): Promise<Row>;
  insertHistory(record: JobHistoryRecord): Promise<void>;
}

export interface JobScope {
  orgId: string;
  branchId: string;
}

export interface JobAccessPort {
  canAccessJob(
    orgId: string,
    jobId: string,
    role: string,
    userId: string,
    scope?: JobScope,
  ): Promise<boolean>;
}
