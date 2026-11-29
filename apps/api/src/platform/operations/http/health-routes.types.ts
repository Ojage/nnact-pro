import type { HealthProbes } from "../health.js";

export interface HealthRouteOptions {
  probes?: HealthProbes;
  timeoutMs?: number;
}
