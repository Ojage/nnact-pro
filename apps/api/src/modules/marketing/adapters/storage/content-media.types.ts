import type { Readable } from "node:stream";

export interface SaveContentMediaInput {
  orgId: string;
  stream: Readable;
  filenameHint?: string | null;
  source?: string | null;
  approvedForMarketing?: boolean;
  uploadedBy?: string | null;
  /** Gallery label: which kind of automated post this asset illustrates. */
  useFor?: string | null;
  /** Alt text. Social platforms index it and Instagram has no caption field. */
  altText?: string | null;
  /** Free-form subject tags, lower-confidence matching signal. */
  tags?: string[];
  /** Only set for `ai_generated`: the prompt the image was built from. */
  aiPrompt?: string | null;
}
