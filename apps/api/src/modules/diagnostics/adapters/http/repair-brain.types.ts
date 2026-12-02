import type { getModelRepairStats, searchRepairBrain } from "../../application/repair-brain.js";
import type { diagnosticWorkflows, equipmentModels, explodedViews, knownFaults, modelParts, repairProcedures, technicalDocuments, testPoints } from "@nnact/db";

export type RepairBrainSearchResult = Awaited<ReturnType<typeof searchRepairBrain>>;

export interface ModelProfileResult {
  model: typeof equipmentModels.$inferSelect;
  faults: Array<typeof knownFaults.$inferSelect>;
  repairProcedures: Array<typeof repairProcedures.$inferSelect>;
  parts: Array<typeof modelParts.$inferSelect>;
  testPoints: Array<typeof testPoints.$inferSelect>;
  documents: Array<typeof technicalDocuments.$inferSelect>;
  explodedViews: Array<typeof explodedViews.$inferSelect>;
  diagnosticWorkflows: Array<typeof diagnosticWorkflows.$inferSelect>;
  repairStats: Awaited<ReturnType<typeof getModelRepairStats>>;
  instanceCount: number;
}
