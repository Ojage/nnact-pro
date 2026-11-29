import type { OUTCOMES } from "./job-repair-brain-workflow";

export type Outcome = (typeof OUTCOMES)[number];

export interface Props {
  jobId: string;
  customerId: string;
  jobStatus: string;
  jobDescription?: string | null;
}
