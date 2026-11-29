import type { SmsProvider } from "./types.js";

export interface SendTestSmsResult {
  provider: SmsProvider;
  id?: string;
  creditsUsed?: number;
}
