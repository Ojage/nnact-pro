export type ResilientFetch = typeof fetch;

export type ResilienceEventDetail = {
  type: "retry" | "circuit-open" | "request-failed";
  method: string;
  path: string;
  attempt: number;
  elapsedMs: number;
  status?: number;
};
