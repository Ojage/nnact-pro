/** What the desktop app keeps to stay signed in. Never written unencrypted. */
export interface StoredSession {
  accessToken: string;
  refreshToken: string;
  /** Epoch ms when the access token expires. */
  accessExpiresAt: number;
  userId: string;
  orgId: string;
  role: string;
  name: string;
  environment: "production" | "sandbox";
}

/** The subset of Electron's safeStorage this module needs (injected for tests). */
export interface Encryptor {
  isEncryptionAvailable(): boolean;
  encryptString(plain: string): Buffer;
  decryptString(encrypted: Buffer): string;
}
