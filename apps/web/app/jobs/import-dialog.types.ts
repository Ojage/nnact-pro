import type { CustomerDTO } from "@nnact/shared";

export type ParsedJob = {
  customerName: string;
  customerPhone?: string;
  title: string;
  date?: string;
  amount?: number;
  raw: string;
  error?: string;
  match?: CustomerDTO | null;
};
