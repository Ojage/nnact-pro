/** Context for evaluating advance-on conditions at a single point in time. */
export interface AdvanceContext {
  /** Fulfilled completion tag (from a page-emitted success). */
  tag?: string;
  /** Element a DOM event landed on (implements .matches(selector)). */
  target?: { matches(selector: string): boolean } | null;
}

export type ResolveStatus = "idle" | "navigate" | "resolving" | "ready" | "missing";
