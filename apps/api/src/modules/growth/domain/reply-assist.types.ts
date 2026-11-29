import type { GrowthReplyIntent } from "@nnact/shared";

export interface ReplyClassification {
  intent: GrowthReplyIntent;
  requiresHuman: boolean;
  humanRouteReason?: string;
  verificationRequested: boolean;
}
