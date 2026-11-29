export interface EtechKeysConfig {
  baseUrl: string;
  legacyBaseUrl: string;
  username?: string;
  password?: string;
  apiKey?: string;
  senderId?: string;
  isActive: boolean;
}

export interface EtechKeysSettingsRow {
  id: string;
  name: string;
  baseUrl: string;
  legacyBaseUrl: string;
  username: string | null;
  password: string | null;
  apiKey: string | null;
  senderId: string | null;
  isActive: boolean;
  providerType: string;
  createdAt: Date;
  updatedAt: Date;
}
