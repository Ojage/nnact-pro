export interface CredentialBlob {
  accessToken: string;
  refreshToken?: string;
  accountId?: string;
  pageId?: string;
  meta?: Record<string, unknown>;
}
