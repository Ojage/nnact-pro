import type { SMS_PROVIDERS } from "./types.js";

/**
 * SMS abstraction — pluggable provider contracts.
 *
 * The API layer talks to ISmsSender; concrete providers (EtechKeys today,
 * Infobip / EchoSMS later) implement the same contract and are resolved via
 * SmsService.resolveSender().
 */
/** Options accepted by every SMS provider. */
export interface SendSMSOptions {
  /** Single recipient E.164 number, or a batch of recipients for bulk sends. */
  to: string | string[];
  /** Message body. */
  message: string;
  /** Maps to the provider's sender id (e.g. "ETECH KEYS"). Defaults to a configured value. */
  from?: string;
}

/** A sender idempotently delivers a message. */
export interface ISmsSender {
  sendSMS(options: SendSMSOptions): Promise<void>;
  /** Optional single-recipient send that returns the provider id (used by test-SMS). */
  sendTestSms?(to: string, message: string, from?: string): Promise<{ id?: string; creditsUsed?: number }>;
}

export type SmsProvider = (typeof SMS_PROVIDERS)[number];
