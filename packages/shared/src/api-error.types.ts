export interface ApiErrorFields {
  status?: number;
  code?: string;
  message?: string;
  retryable?: boolean;
  retryAfterSeconds?: number;
  requestId?: string;
  fieldErrors?: Record<string, string[]>;
  details?: unknown;
}
