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

export function appendBranchToPath(
  input: string,
  branch: string | null | undefined,
  base = "http://localhost",
): string {
  if (!branch) return input;
  try {
    const absolute = /^https?:\/\//i.test(input);
    const url = new URL(input, base);
    if (isExemptPath(`${url.pathname}${url.search}`)) return input;
    url.searchParams.set("branch", branch);
    return absolute ? url.toString() : `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return input;
  }
}
