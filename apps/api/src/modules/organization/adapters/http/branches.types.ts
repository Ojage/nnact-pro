import type { BranchDTO } from "../../../../platform/tenancy/branches-access.js";

export interface MyBranchesDTO {
  org: { id: string; name: string; shortName: string; publicId: string };
  branches: BranchDTO[];
  requestedBranchId: string | null;
  /** The branch this session works in. With one branch, it is that branch. */
  activeBranchId: string | null;
  /** Owners add and manage branches. */
  canAddBranch: boolean;
}
