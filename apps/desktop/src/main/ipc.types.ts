import type { SyncProgress } from "./desktop-sync.types.js";

/** What the setup screen needs to know when it opens. */
export interface SetupState {
  serverHost: string;
  webUrl: string;
  deviceName: string;
  signedIn: boolean;
  personName: string | null;
  branchName: string | null;
}

export type SignInOutcome =
  | { ok: true; personName: string }
  | { ok: false; reason: "cancelled" | "declined" | "timeout" | "exchange_failed" | "offline" };

export interface BranchOption {
  publicId: string;
  name: string;
  isDefault: boolean;
}

export interface BranchList {
  orgId: string;
  orgName: string;
  branches: BranchOption[];
}

export type ServerChangeResult = { ok: true; serverHost: string } | { ok: false; error: string };

/** The setup window's bridge (exposed by preload/setup.ts as window.nnactSetup). */
export interface SetupBridge {
  state(): Promise<SetupState>;
  setServer(webUrl: string, apiUrl: string): Promise<ServerChangeResult>;
  signIn(): Promise<SignInOutcome>;
  cancelSignIn(): Promise<void>;
  branches(): Promise<BranchList>;
  chooseBranch(publicId: string): Promise<void>;
  download(): Promise<SyncProgress>;
  onProgress(listener: (progress: SyncProgress) => void): () => void;
  finish(): Promise<void>;
}
