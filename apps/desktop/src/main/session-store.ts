import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Encryptor, StoredSession } from "./session-store.types.js";

/**
 * Keeps the session encrypted with the operating system's key store
 * (Electron safeStorage: DPAPI on Windows, Secret Service on Linux).
 *
 * SECURITY: if the system cannot encrypt, the session lives in memory only and
 * the person signs in again next launch; tokens are never written in clear.
 */
export class SessionStore {
  private memory: StoredSession | null = null;
  private readonly file: string;

  constructor(
    userData: string,
    private readonly encryptor: Encryptor,
  ) {
    this.file = join(userData, "session.bin");
  }

  load(): StoredSession | null {
    if (this.memory) return this.memory;
    if (!existsSync(this.file) || !this.encryptor.isEncryptionAvailable()) return null;
    try {
      this.memory = JSON.parse(this.encryptor.decryptString(readFileSync(this.file))) as StoredSession;
      return this.memory;
    } catch {
      // Unreadable (another user, a damaged file): forget it and sign in again.
      this.clear();
      return null;
    }
  }

  save(session: StoredSession): void {
    this.memory = session;
    if (!this.encryptor.isEncryptionAvailable()) return;
    writeFileSync(this.file, this.encryptor.encryptString(JSON.stringify(session)), { mode: 0o600 });
  }

  clear(): void {
    this.memory = null;
    rmSync(this.file, { force: true });
  }
}
