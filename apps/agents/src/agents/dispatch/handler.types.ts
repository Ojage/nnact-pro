import type { DispatchCandidate, DispatchEligibleJob } from "@nnact/shared";

export interface RankResponse {
  job: DispatchEligibleJob;
  fingerprint: string;
  candidates: DispatchCandidate[];
  causes: string[];
}
