import type { JobDTO } from "@nnact/shared";
import type { JobLineItemDraft } from "@/components/job-line-item-dialog";

export interface JobPricingPanelProps {
  job: JobDTO;
}

export type LineModal = { mode: "add"; description?: string } | { mode: "edit"; lineId: string; draft: JobLineItemDraft } | null;
