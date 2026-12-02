// Autopilot sector allocation — statistically cautious, not reply-count chasing.
export interface SectorAllocationInput {
  sectorId: string;
  name: string;
  pinned: boolean;
  excluded: boolean;
  paused: boolean;
  manualOverride?: number | null;
  /** Contacts attempted in the observation window. */
  contacts: number;
  minSampleSize: number;
  observationDays: number;
  daysObserved: number;
  qualifiedMeetings: number;
  assessments: number;
  acceptedEstimates: number;
  wonRevenueCents: number;
  positiveReplies: number;
  objections: number;
  unsubscribes: number;
  bounces: number;
  complaints: number;
  currentWeight: number;
}

export interface SectorAllocationResult {
  sectorId: string;
  previousAllocation: number;
  newAllocation: number;
  reasoning: string;
}

export interface AllocationOptions {
  dailyCapacity: number;
  explorationPercent: number;
}
