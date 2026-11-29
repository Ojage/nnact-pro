export type ServiceState = "stopped" | "starting" | "running" | "unhealthy" | "crashed" | "stopping";

export interface ServiceStatus {
  name: string;
  description: string;
  state: ServiceState;
  pid: number | null;
  port: number | null;
  startedAt: string | null;
  uptimeMs: number | null;
  healthy: boolean | null;
  exitCode: number | null;
  detail: string | null;
  autostart: boolean;
}

export interface ActionResult {
  ok: boolean;
  name: string;
  message: string;
  unchanged?: boolean;
}
