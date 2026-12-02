export interface SmsApiResponse {
  success?: boolean;
  id?: string;
  credits_used?: number;
  error?: string;
}

export interface SendSmsResult {
  id: string;
  creditsUsed: number;
}
