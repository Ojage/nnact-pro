// Default sector catalogue for NNACT-style commercial HVAC / maintenance outreach.
export interface DefaultSectorSeed {
  slug: string;
  name: string;
  services: string[];
  equipmentTypes: string[];
  decisionMakers: string;
  hypotheses: { text: string; supported: boolean }[];
}
