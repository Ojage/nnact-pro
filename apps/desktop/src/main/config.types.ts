/** Where this desktop app's company lives: NNACT's cloud or a self-hosted server. */
export interface ServerConfig {
  /** The staff console, e.g. https://pro.nnact.com. Browser sign-in opens here. */
  webUrl: string;
  /** The API, e.g. https://api.pro.nnact.com. */
  apiUrl: string;
}

/** The branch this computer works for, chosen during setup. */
export interface BranchChoice {
  orgId: string;
  orgName: string;
  branchPublicId: string;
  branchName: string;
}

export interface DesktopConfig {
  server: ServerConfig;
  /** Stable id for this installation, reported with sync and device health. */
  deviceId: string;
  branch: BranchChoice | null;
  /** Set once the first data download finished; setup is then skipped. */
  setupCompletedAt: string | null;
}
