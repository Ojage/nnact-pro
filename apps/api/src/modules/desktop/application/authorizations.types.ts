export interface NewAuthorization {
  userId: string;
  codeChallenge: string;
  redirectUri: string;
  deviceName: string;
  platform: string;
}

export interface RedeemRequest {
  code: string;
  codeVerifier: string;
  redirectUri: string;
}

export type RedeemResult =
  | { ok: true; userId: string; deviceName: string; platform: string }
  | { ok: false; reason: "invalid_grant" };
