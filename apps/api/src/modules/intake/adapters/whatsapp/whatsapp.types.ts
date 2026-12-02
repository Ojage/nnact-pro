export interface WhatsAppConfig {
  orgId: string;
  phoneNumberId: string;
  businessAccountId: string | null;
  accessToken: string;
  appSecret: string;
  verifyToken: string;
  mediaRetentionDays: number;
  source: "database" | "environment";
}

export interface DownloadedMedia {
  buffer: Buffer;
  contentType: string;
  fileName: string | null;
}
