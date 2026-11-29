import type { CurrencyCode } from "@nnact/shared";

export interface JobLineItemDraft {
  description: string;
  quantity: number;
  unitPrice: number;
  unitCost: number;
}

export interface JobLineItemDialogProps {
  open: boolean;
  mode: "add" | "edit";
  initial?: JobLineItemDraft | null;
  submitting?: boolean;
  error?: string | null;
  currency?: CurrencyCode;
  defaultDescription?: string;
  onClose: () => void;
  onSubmit: (draft: JobLineItemDraft) => void;
}
