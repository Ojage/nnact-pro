export interface MintedToken {
  token: string; // plaintext — return to the caller once, never persist
  tokenHash: string; // store this
  prefix: string; // store for display, e.g. "NNPAbC12345"
}
