export interface MirrorOutboundInput {
  orgId: string;
  outboundMessageId: string;
  campaignId: string;
  recipientId: string;
  prospectId: string;
  senderIdentityId: string;
  toEmail: string;
  subject: string;
  bodyText: string;
  providerMessageId?: string | null;
}
