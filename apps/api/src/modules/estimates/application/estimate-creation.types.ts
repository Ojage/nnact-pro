import type { db } from "@nnact/db";

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export interface EstimateCreationLine {
  description: string;
  quantity: number;
  unitPrice: number;
  unitCost?: number;
  unit?: string | null;
}
