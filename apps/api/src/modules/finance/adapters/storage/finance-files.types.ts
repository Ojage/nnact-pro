import type { Readable } from "node:stream";

export interface SaveFinanceReceiptInput {
  stream: Readable;
  filenameHint?: string | null;
}

export interface FinanceReceiptRecord {
  fileId: string;
  orgId: string;
  objectKey: string;
  contentType: string;
  fileName: string | null;
  fileSize: number;
  uploadedAt: string;
}
