export interface InstallRow {
  installId: string;
  webhookUrl: string | null;
  manifestWebhook: string | null;
  secret: string;
  events: string[];
  transform: string;
}
