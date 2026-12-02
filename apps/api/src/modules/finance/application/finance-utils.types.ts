import type { db } from "@nnact/db";

export type FinanceTx = Parameters<Parameters<typeof db.transaction>[0]>[0];
