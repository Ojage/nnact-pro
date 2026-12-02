import type { SourcingCandidate } from "@nnact/shared";

export interface SourcingContext {
  job: { id: string; title: string | null; description: string | null; status: string };
  fingerprint: string;
  candidates: SourcingCandidate[];
  suppliers: Array<{ id: string; name: string; area: string | null }>;
}
