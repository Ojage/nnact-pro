// ── DB-backed store ──
export type DocumentKind = "invoice" | "estimate";

export interface StoredDocument {
  id: string;
  kind: DocumentKind;
  documentId: string;
  filename: string;
  mime: string;
  sizeBytes: number;
  sha256: string;
  createdAt: string;
}

export interface DocumentHubEntry {
  kind: DocumentKind;
  documentId: string;
  number: string;
  status: string;
  total: number;
  customerName: string | null;
  customerId: string | null;
  jobId: string;
  jobTitle: string | null;
  createdAt: string;
  stored: StoredDocument | null;
  emailsSent: number;
  lastEmailAt: string | null;
  lastEmailStatus: "pending" | "sent" | "failed" | null;
}
