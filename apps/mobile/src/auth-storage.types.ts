import type { StaffAuthResponseDTO } from "@nnact/shared";

export interface StoredStaffSession {
  accessToken: string;
  refreshToken: string;
  user: StaffAuthResponseDTO["user"];
  orgId: string;
  branchPublicId?: string;
}
