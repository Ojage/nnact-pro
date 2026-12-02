export interface ResolveOptions {
  /** Max attempts, each spaced `interval` apart. */
  tries?: number;
  /** Delay between attempts, ms. */
  interval?: number;
  /** Reject display:none / zero-size elements. Defaults to true. */
  visibleOnly?: boolean;
}
