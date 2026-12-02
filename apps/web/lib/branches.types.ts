export interface BranchDTO {
  id: string;
  name: string;
  isDefault: boolean;
}

export interface WorkingOrgDTO {
  id: string;
  name: string;
  shortName: string;
  publicId: string;
}

export interface MyBranchesDTO {
  org: WorkingOrgDTO;
  branches: BranchDTO[];
  requestedBranchId: string | null;
  activeBranchId: string | null;
  canAddBranch: false;
}
