export interface NormalizedInboundEmail {
  provider: string;
  externalId: string;
  fromEmail: string;
  toEmail: string;
  subject?: string;
  bodyText: string;
  providerMessageId?: string;
}
