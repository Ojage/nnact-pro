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
  const owner = role === "owner";
  const everything = owner || !user || user.branchAccess !== "specific";
  // Inactive branches keep their records for owners; nobody else works in them.
  const usable = owner ? undefined : eq(branches.status, "active");
  const columns = { id: branches.publicId, name: branches.name, isDefault: branches.isDefault, code: branches.code, status: branches.status };
  const rows = everything
    ? await db
        .select(columns)
        .from(branches)
        .where(and(eq(branches.orgId, orgId), usable))
        .orderBy(asc(branches.name))
    : await db
        .select(columns)
        .from(branches)
        .innerJoin(branchMemberships, eq(branchMemberships.branchId, branches.id))
        .where(and(eq(branches.orgId, orgId), eq(branchMemberships.userId, userId), usable))
        .orderBy(asc(branches.name));
  return rows.sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
}
