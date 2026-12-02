import type { NNACT_USER_IDS } from "./ids.js";

/** Real-world equipment models NNACT catalogues and services, used to seed the live Repair Brain. */
export interface EquipmentModelSeedRow {
  id: string;
  manufacturer: string;
  modelNumber: string;
  modelName: string;
  category: string;
  normalizedIdentifier: string;
}

export interface EquipmentSeedRow {
  id: string;
  customerIndex: number;
  propertyIndex: number;
  modelIndex: number;
  type: string;
  make: string;
  model: string;
  serial: string;
  condition: string;
  assetTag?: string;
}

export interface JobSeedSpec {
  id: string;
  customerIndex: number;
  propertyIndex: number;
  equipmentIndex?: number;
  assignee: keyof typeof NNACT_USER_IDS;
  title: string;
  description: string;
  status: "lead" | "scheduled" | "in_progress" | "completed" | "canceled";
  dayOffset: number;
  hour?: number;
  totalXaf: number;
  kind: "historical" | "active" | "pm" | "today";
}
