import type { SmsProvider } from "./local.types.js";
export type { ISmsSender, SendSMSOptions, SmsProvider } from "./local.types.js";

export const SMS_PROVIDERS = ["etechkeys", "infobip", "echosms"] as const;

export function isSmsProvider(value: unknown): value is SmsProvider {
  return typeof value === "string" && (SMS_PROVIDERS as readonly string[]).includes(value);
}

/** Raised by senders; `statusCode` mirrors an HTTP status for route handlers. */
export class SmsError extends Error {
  statusCode: number;
  provider: string;
  constructor(message: string, statusCode = 500, provider = "sms") {
    super(message);
    this.name = "SmsError";
    this.statusCode = statusCode;
    this.provider = provider;
  }
}