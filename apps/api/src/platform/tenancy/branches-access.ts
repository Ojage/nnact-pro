import { asc, and, eq } from "drizzle-orm";
import { branchMemberships, branches, db, users } from "@nnact/db";
import type { BranchDTO } from "./branches-access.types.js";
export type { BranchDTO } from "./branches-access.types.js";

export async function branchesForUser(orgId: string, userId: string, role: string): Promise<BranchDTO[]> {
  const [user] = await db
    .select({ branchAccess: users.branchAccess })
    .from(users)
    .where(and(eq(users.id, userId), eq(users.orgId, orgId)))
    .limit(1);
  const everything = role === "owner" || !user || user.branchAccess !== "specific";
  const rows = everything
    ? await db
        .select({ id: branches.publicId, name: branches.name, isDefault: branches.isDefault })
        .from(branches)
        .where(eq(branches.orgId, orgId))
        .orderBy(asc(branches.name))
    : await db
        .select({ id: branches.publicId, name: branches.name, isDefault: branches.isDefault })
        .from(branches)
        .innerJoin(branchMemberships, eq(branchMemberships.branchId, branches.id))
        .where(and(eq(branches.orgId, orgId), eq(branchMemberships.userId, userId)))
        .orderBy(asc(branches.name));
  return rows.sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
}
