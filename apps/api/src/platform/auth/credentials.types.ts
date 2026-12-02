import type { AUTH_AUDIENCES } from "@nnact/shared";

export interface StaffJwtClaims {
  aud: typeof AUTH_AUDIENCES.staff;
  userId: string;
  orgId: string;
  role: string;
  name?: string;
  email?: string;
  mustChangePassword?: boolean;
  /** The identity signed in; userId is the active membership. */
  identityId?: string;
  /** Present only on a sandbox session: orgId/userId are then the sandbox org and shadow user. */
  env?: "sandbox";
  /** Sandbox sessions: the person's production organization and user. */
  homeOrgId?: string;
  homeUserId?: string;
}

export interface CustomerJwtClaims {
  aud: typeof AUTH_AUDIENCES.customer;
  accountId: string;
  name?: string;
  email?: string;
}

export type JwtClaims = StaffJwtClaims;

/** Short-lived proof of a password sign-in, used only to choose an organization. */
export interface IdentitySelectionClaims {
  aud: "identity-select";
  identityId: string;
}
