import type { DesktopAuthorizationRequest } from "@/lib/api.types";

export type AuthorizeStage = "checking" | "review" | "approving" | "approved" | "declined" | "invalid" | "failed";

/** The request the desktop app put in the address bar, already checked. */
export interface ParsedDesktopRequest extends DesktopAuthorizationRequest {
  state: string;
}

export interface SignedInPerson {
  name: string;
  email: string | null;
}
