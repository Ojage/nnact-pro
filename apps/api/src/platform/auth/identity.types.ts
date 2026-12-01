import type { Identity, Queryable } from "@nnact/db";

export interface MembershipSummary {
  membershipId: string;
  role: string;
  org: { id: string; name: string; publicId: string };
}

export interface LoginLookup {
  email?: string;
  phone?: string;
}

export type IdentityRow = Identity;

export type IdentityWriter = Queryable;
