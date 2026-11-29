export interface AuthedRequestOptions {
  idempotencyKey?: string;
  queueOffline?: boolean;
}

export interface OtpRequestResult {
  sent: boolean;
  devCode?: string;
  message?: string;
}
