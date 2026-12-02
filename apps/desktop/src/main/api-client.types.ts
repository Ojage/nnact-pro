/** A failed API call; status 0 means no response (offline or timed out). */
export interface ApiFailure {
  status: number;
  code?: string;
  message: string;
}
