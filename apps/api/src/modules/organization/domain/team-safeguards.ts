import type { TeamActor, TeamChange, TeamGuardResult, TeamSnapshot } from "./team-safeguards.types.js";
export type { TeamActor, TeamChange, TeamGuardResult, TeamSnapshot, TeamTarget, UserRole } from "./team-safeguards.types.js";

export function guardTeamCreate(actor: TeamActor): TeamGuardResult {
  if (actor.role !== "owner") {
    return {
      ok: false,
      code: 403,
      error: "Only owners can add team members.",
      hint: "Ask an owner to invite them.",
    };
  }
  return { ok: true };
}

export function guardTeamChange(snapshot: TeamSnapshot, change: TeamChange): TeamGuardResult {
  // Rule 1 — team management is an owner capability.
  if (snapshot.actor.role !== "owner") {
    return {
      ok: false,
      code: 403,
      error: "Only owners can manage team members.",
      hint: "Ask an owner to make this change.",
    };
  }

  const actingOnSelf = snapshot.actor.id === snapshot.target.id;

  // Rule 2 — no self-removal or self role change.
  if (actingOnSelf) {
    if (change.kind !== "role") {
      return {
        ok: false,
        code: 409,
        error: "You cannot remove your own account.",
        hint: "Another owner must remove you from the team.",
      };
    }
    if (change.targetRole !== snapshot.target.role) {
      return {
        ok: false,
        code: 409,
        error: "You cannot change your own role.",
        hint: "Ask another owner to change your role.",
      };
    }
  }

  // Rule 3 — the final active owner is protected.
  const isActiveOwner = snapshot.target.role === "owner" && snapshot.target.active;
  if (isActiveOwner && snapshot.otherActiveOwners === 0) {
    if (change.kind === "role" && change.targetRole !== "owner") {
      return {
        ok: false,
        code: 409,
        error: "The final owner cannot be demoted.",
        hint: "Promote another team member to owner first.",
      };
    }
    if (change.kind !== "role") {
      return {
        ok: false,
        code: 409,
        error: "The final owner cannot be removed.",
        hint: "Promote another team member to owner first.",
      };
    }
  }

  return { ok: true };
}
