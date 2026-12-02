export interface CachedResponse {
  statusCode: number;
  headers: Record<string, string>;
  body: string;
  expiresAt: number;
}

export interface ErrorWithExtras {
  statusCode?: number;
  code?: string;
  message?: string;
  retryable?: boolean;
  retryAfterSeconds?: number;
  retryAfter?: number | string;
  requestId?: string;
  fieldErrors?: Record<string, string[]>;
  details?: unknown;
  validation?: Array<{ instancePath?: string; message?: string; params?: { missingProperty?: string } }>;
}

export interface StandardErrorFields {
  status: number;
  message?: string;
  code?: string;
  retryable?: boolean;
  retryAfterSeconds?: number;
  requestId?: string;
  fieldErrors?: Record<string, string[]>;
  details?: unknown;
}

export interface StandardErrorBody {
  error: string;
  code: string;
  retryable: boolean;
  requestId?: string;
  retryAfterSeconds?: number;
  fieldErrors?: Record<string, string[]>;
  details?: unknown;
}

export interface ResilienceHookOptions {
  requestId?: boolean;
}
