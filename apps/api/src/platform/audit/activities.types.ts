import type { BranchScope } from "../tenancy/branch-scope.js";

export interface ActivityRefs {
  customerId?: string | null;
  jobId?: string | null;
  scope?: BranchScope;
}
