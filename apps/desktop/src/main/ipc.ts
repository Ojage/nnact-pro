/** IPC channel names shared by the main process and the setup preload. */
export const IPC = {
  state: "setup:state",
  setServer: "setup:set-server",
  signIn: "setup:sign-in",
  cancelSignIn: "setup:cancel-sign-in",
  branches: "setup:branches",
  chooseBranch: "setup:choose-branch",
  download: "setup:download",
  progress: "setup:progress",
  finish: "setup:finish",
} as const;
