import type { Database, Queryable } from "@nnact/db";
import type { UserRole } from "../../../platform/auth/authorization.js";
import type * as dbSchema from "@nnact/db/schema";

export type Db = Database;

export type Tx = Queryable;

export interface SyncActor {
  role: UserRole;
  userId: string;
  branchId?: string;
}

/** The syncable tables; each has id, orgId and version columns. */
export type SyncTable =
  | typeof dbSchema.jobs
  | typeof dbSchema.lineItems
  | typeof dbSchema.invoices
  | typeof dbSchema.appointments
  | typeof dbSchema.customers
  | typeof dbSchema.estimates
  | typeof dbSchema.payments;
