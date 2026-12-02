import type { DesktopDownload, DesktopOs, NavigatorWithHints } from "./desktop-downloads.types";

/** Installers are published to GitHub Releases by .github/workflows/desktop-release.yml. */
const RELEASES = "https://github.com/Ojage/nnact-pro/releases";
const latest = (file: string) => `${RELEASES}/latest/download/${file}`;

export const DESKTOP_RELEASES_URL = RELEASES;

export const DESKTOP_DOWNLOADS: DesktopDownload[] = [
  { id: "windows", os: "windows", label: "Windows", detail: "Windows 10 or 11, 64-bit · installer (.exe)", file: "NNACT-Pro-Setup.exe", href: latest("NNACT-Pro-Setup.exe") },
  { id: "appimage", os: "linux", label: "Linux (AppImage)", detail: "Any 64-bit distribution · runs without installing", file: "NNACT-Pro.AppImage", href: latest("NNACT-Pro.AppImage") },
  { id: "deb", os: "linux", label: "Linux (.deb)", detail: "Ubuntu, Debian and Mint · 64-bit", file: "nnact-pro_amd64.deb", href: latest("nnact-pro_amd64.deb") },
];

/** Best guess at the visitor's operating system; null on phones, Macs and unknowns. */
export function detectDesktopOs(): DesktopOs | null {
  if (typeof navigator === "undefined") return null;
  const hinted = (navigator as NavigatorWithHints).userAgentData?.platform ?? "";
  const source = `${hinted} ${navigator.userAgent}`.toLowerCase();
  if (/android|iphone|ipad|cros/.test(source)) return null;
  if (source.includes("win")) return "windows";
  if (source.includes("linux")) return "linux";
  return null;
}
