export type DesktopOs = "windows" | "linux";

export interface DesktopDownload {
  id: "windows" | "appimage" | "deb";
  os: DesktopOs;
  label: string;
  detail: string;
  file: string;
  href: string;
}

/** User-Agent Client Hints, not yet in every TypeScript DOM library. */
export type NavigatorWithHints = Navigator & { userAgentData?: { platform?: string } };
