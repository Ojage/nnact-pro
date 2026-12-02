export interface StaleItem {
  itemId: string;
  name: string;
  category: string;
  freshnessDays: number;
  lastObservedAt: string | null;
  daysStale: number | null;
}

export interface BillLineMatch {
  itemId: string;
  billLineId: string;
  description: string;
  unitPriceCents: number;
  issueDate: string;
}
