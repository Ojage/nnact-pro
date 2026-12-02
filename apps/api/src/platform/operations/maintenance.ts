import { readFileSync } from "node:fs";
import type { MaintenanceReader, MaintenanceState } from "./maintenance.types.js";
export type { MaintenanceReader, MaintenanceState } from "./maintenance.types.js";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const EXEMPT_MUTATIONS = new Set([
  "POST /api/auth/login",
  "POST /api/auth/register",
  "POST /api/auth/refresh",
  "POST /api/customer-auth/login",
  "POST /api/customer-auth/register",
  "POST /api/customer-auth/refresh",
  "POST /api/operations/maintenance/exit",
]);

export function isMutatingMethod(method: string): boolean {
  return !SAFE_METHODS.has(method.toUpperCase());
}

export function isMaintenanceExempt(method: string, pathname: string): boolean {
  return EXEMPT_MUTATIONS.has(`${method.toUpperCase()} ${pathname}`);
}

export class FileMaintenanceReader implements MaintenanceReader {
  readonly path: string;

  constructor(path: string) {
    this.path = path;
  }

  read(): MaintenanceState {
    try {
      const value: unknown = JSON.parse(readFileSync(this.path, "utf8"));
      if (
        !value ||
        typeof value !== "object" ||
        (value as { version?: unknown }).version !== 1 ||
        typeof (value as { active?: unknown }).active !== "boolean"
      ) {
        throw new Error("invalid maintenance state");
      }
      return { active: (value as { active: boolean }).active };
    } catch {
      return { active: true };
    }
  }
}

export function maintenanceReaderFromEnvironment(): MaintenanceReader {
  const path = process.env.NNPMAINTENANCE_FILE;
  return path
    ? new FileMaintenanceReader(path)
    : { read: () => ({ active: false }) };
}

export class WorkerDrainTracker {
  #activeJobs = 0;

  readonly maintenance: MaintenanceReader;

  constructor(maintenance: MaintenanceReader) {
    this.maintenance = maintenance;
  }

  begin(): (() => void) | undefined {
    if (this.maintenance.read().active) return undefined;
    this.#activeJobs++;
    let finished = false;
    return () => {
      if (finished) return;
      finished = true;
      this.#activeJobs--;
    };
  }

  status(): { activeJobs: number; drained: boolean; maintenance: boolean } {
    const maintenance = this.maintenance.read().active;
    return {
      activeJobs: this.#activeJobs,
      drained: maintenance && this.#activeJobs === 0,
      maintenance,
    };
  }
}
