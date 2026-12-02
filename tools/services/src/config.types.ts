import type { STOP_SIGNALS } from "./config.js";

export type StopSignal = (typeof STOP_SIGNALS)[number];

export type Healthcheck =
  | { type: "http"; url: string }
  | { type: "tcp"; port: number }
  | { type: "process" };

export interface ServiceDefinition {
  name: string;
  description: string;
  /** Absolute, resolved, and inside the repository root. */
  cwd: string;
  command: string;
  args: string[];
  port: number | null;
  healthcheck: Healthcheck;
  /** Absolute path of a KEY=VALUE file whose values are passed in and redacted from logs. */
  envFile: string | null;
  env: Record<string, string>;
  autostart: boolean;
  dependsOn: string[];
  stopSignal: StopSignal;
  stopTimeoutMs: number;
}

export interface ServicesConfig {
  /** The file this came from. */
  file: string;
  /** Absolute repository root every relative path resolves against. */
  root: string;
  logs: { maxBytes: number; keep: number };
  services: ServiceDefinition[];
}
