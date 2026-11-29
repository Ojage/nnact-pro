import type { branchMemberships, branches } from "./branches.js";

export type Branch = typeof branches.$inferSelect;

export type BranchMembership = typeof branchMemberships.$inferSelect;
