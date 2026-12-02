export interface Freshness {
  stale: Array<{ itemId: string; name: string; category: string; daysStale: number | null }>;
  matches: Array<{ itemId: string; billLineId: string; description: string; unitPriceCents: number; issueDate: string }>;
}
