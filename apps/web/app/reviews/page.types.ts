export interface Review {
  id: string;
  orgId: string;
  jobId: string;
  rating: number;
  comment?: string | null;
  createdAt: string;
}

export interface ReviewList {
  reviews: Review[];
  average: number;
  count: number;
}

export type SortField = "rating" | "date";
