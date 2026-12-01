import type { EnvironmentKind } from "@nnact/shared";

/** The person signing in: always their production user row. */
export interface StaffPerson {
  id: string;
  orgId: string;
  role: string;
  name: string;
  email: string;
  mustChangePassword?: boolean;
  title?: string | null;
  about?: string | null;
  profilePictureUrl?: string | null;
  /** The person's identity; looked up from the membership when absent. */
  identityId?: string | null;
}

/** The sandbox identity a person works as when they chose the sandbox. */
export interface SandboxIdentity {
  sandboxOrgId: string;
  shadowUserId: string;
}

export interface StaffSessionPayload {
  /** The identity signed in; with the membership (user.id) it is the session's subject. */
  identityId: string | null;
  token: string;
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: PublicStaffUser;
  /** The organization this session works in: the sandbox org in the sandbox. */
  orgId: string;
  /** The person's production organization. */
  homeOrgId: string;
  mustChangePassword: boolean;
  environment: EnvironmentKind;
}

export interface PublicStaffUser {
  id: string;
  name: string;
  email: string;
  role: string;
  orgId: string;
  homeOrgId: string;
  mustChangePassword: boolean;
  title: string | null;
  about: string | null;
  profilePictureUrl: string | null;
  environment: EnvironmentKind;
}
