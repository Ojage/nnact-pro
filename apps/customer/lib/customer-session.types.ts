import type { CustomerAuthResponseDTO } from "@nnact/shared";

export interface CustomerSession extends CustomerAuthResponseDTO {
  activeOrgId: string | null;
}
