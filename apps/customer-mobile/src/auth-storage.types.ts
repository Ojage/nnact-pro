import type { CustomerAuthResponseDTO, CustomerOrgLinkDTO } from "@nnact/shared";

export interface StoredCustomerSession {
  accessToken: string;
  refreshToken: string;
  user: CustomerAuthResponseDTO["user"];
  orgs: CustomerOrgLinkDTO[];
  activeOrgId: string | null;
}
