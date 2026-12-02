import type { db } from "@nnact/db";

export type CbTx = Parameters<Parameters<typeof db.transaction>[0]>[0];
