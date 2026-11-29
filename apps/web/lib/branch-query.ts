const EXEMPT_PATH_PATTERNS = [
  /^\/api\/auth(?:\/|$|\?)/,
  /^\/api\/health(?:\/|$|\?)/,
  /^\/api\/portal(?:\/|$|\?)/,
  /^\/api\/push-tokens(?:\/|$|\?)/,
  /^\/api\/firebase(?:\/|$|\?)/,
  /^\/api\/webhooks\/stripe(?:\/|$|\?)/,
];

function isExemptPath(pathname: string): boolean {
  return EXEMPT_PATH_PATTERNS.some((pattern) => pattern.test(pathname));
}

function toUrl(input: string, base?: string): URL | null {
  try {
    if (/^https?:\/\//i.test(input)) return new URL(input);
    const origin =
      base ?? (typeof window !== "undefined" ? window.location.origin : "http://localhost");
    return new URL(input, origin);
  } catch {
    return null;
  }
}

export function getActiveBranchFromLocation(): string | null {
  if (typeof window === "undefined") return null;
  const branch = new URLSearchParams(window.location.search).get("branch");
  return branch && branch.trim() ? branch : null;
}

export function appendBranchToPath(
  input: string,
  branch: string | null | undefined,
  base?: string,
): string {
  if (!branch) return input;
  const url = toUrl(input, base);
  if (!url) return input;
  if (isExemptPath(`${url.pathname}${url.search}`)) return input;
  url.searchParams.set("branch", branch);
  if (/^https?:\/\//i.test(input)) return url.toString();
  return `${url.pathname}${url.search}${url.hash}`;
}
