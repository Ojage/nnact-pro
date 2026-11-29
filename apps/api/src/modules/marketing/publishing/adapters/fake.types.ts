import type { CredentialStorePort } from "../ports/index.js";

export interface FakeDeps {
  credentialStore: CredentialStorePort;
  endpoint: string;
}
