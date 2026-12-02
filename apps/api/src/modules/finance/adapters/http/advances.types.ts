import type { cashAdvances, reimbursements } from "@nnact/db";

export type AdvanceRow = typeof cashAdvances.$inferSelect;

export type ReimbursementRow = typeof reimbursements.$inferSelect;
