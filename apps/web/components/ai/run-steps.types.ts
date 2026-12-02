import type { AiRunState } from "@nnact/shared";

export interface AiPipelineStep {
  state: AiRunState;
  label: string;
}
