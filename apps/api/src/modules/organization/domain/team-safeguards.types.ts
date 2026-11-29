// Team-management safeguards. Pure rules so they can be unit-tested without a
// database; the users route runs them inside a transaction (with an advisory
// lock on the org) so the owner count cannot race a concurrent change.
//
// Rules:
//   1. Only owners manage the team (403).
//   2. A user cannot change their own role or remove themselves (409) — another
//      owner must perform the change so the account is never orphaned.
//   3. The final active owner can never be demoted or removed (409) — an org
//      must always keep at least one owner with access.
export type UserRole = "owner" | "dispatcher" | "secretary" | "technician";

export type TeamChange =
  | { kind: "role"; targetRole: UserRole }
  | { kind: "deactivate" }
  | { kind: "remove" };

export interface TeamActor {
  id: string;
  role: UserRole;
}

export interface TeamTarget {
  id: string;
  role: UserRole;
  active: boolean;
}

export interface TeamSnapshot {
  actor: TeamActor;
  target: TeamTarget;
  /** Number of other active owners in the org, excluding the target. */
  otherActiveOwners: number;
}

export type TeamGuardResult =
  | { ok: true }
  | { ok: false; code: 403 | 409; error: string; hint?: string };
