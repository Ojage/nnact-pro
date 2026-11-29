export interface Options {
  apiUrl: string;
  orgId: string | null;
  once: boolean;
  speed: number;
  errorRate: number;
  includePlanned: boolean;
}

export interface Script {
  task: string;
  label: string;
  steps: Array<{ name: string; label: string; summary?: string; fields?: Record<string, unknown> }>;
}
