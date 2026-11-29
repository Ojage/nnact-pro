export interface VoiceNoteRecord {
  id: string;
  orgId: string;
  jobId: string;
  authorUserId: string;
  objectKey: string;
  contentType: string;
  fileName: string | null;
  fileSize: number | null;
  durationMs: number;
  createdAt: Date;
}
