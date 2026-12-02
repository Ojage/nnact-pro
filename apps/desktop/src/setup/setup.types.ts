import type { SetupBridge } from "../main/ipc.types.js";

export type StepId = "welcome" | "server" | "signin" | "branch" | "download" | "ready";

declare global {
  interface Window {
    nnactSetup: SetupBridge;
  }
}
