import type { AUTH_AUDIENCES } from "@nnact/shared";

export interface StaffJwtClaims {
  aud: typeof AUTH_AUDIENCES.staff;
  userId: string;
  orgId: string;
  role: string;
  name?: string;
  email?: string;
  mustChangePassword?: boolean;
}

export interface CustomerJwtClaims {
  aud: typeof AUTH_AUDIENCES.customer;
  accountId: string;
  name?: string;
  email?: string;
}

export type JwtClaims = StaffJwtClaims;
