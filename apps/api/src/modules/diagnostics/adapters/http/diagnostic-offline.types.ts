import type { z } from "zod";
import type { batchSchema } from "./diagnostic-offline.js";

export type OfflineOp = z.infer<typeof batchSchema>["ops"][number];

export type OfflineResult = {
  opId: string;
  ok: boolean;
  conflict?: { currentVersion: number };
  error?: string;
};
