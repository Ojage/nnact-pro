import type { expenses } from "@nnact/db";

export type ExpenseRow = typeof expenses.$inferSelect;
