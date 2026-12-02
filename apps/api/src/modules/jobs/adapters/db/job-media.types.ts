import type { Readable } from "node:stream";

export interface PhotoRecord {
  id: string;
  orgId: string;
  jobId: string;
  objectKey: string;
  contentType: string;
  fileName: string | null;
  fileSize: number | null;
  uploadedAt: Date;
  createdAt: Date;
}

export interface SavePhotoInput {
  stream: Readable;
  filenameHint?: string | null;
}

export type OrgBrandingAsset = "logo" | "signature" | "stamp";
