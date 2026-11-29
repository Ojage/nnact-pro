import type { AiProviderId, ContentBriefDTO } from "@nnact/shared";

export interface PlanResult {
  topic: string;
  angle: string;
  contentType: ContentBriefDTO["contentType"];
  categoryName: string;
  imageNeeded: boolean;
  imageStrategy: ContentImageStrategy;
  providerUsed: AiProviderId | "LOCAL";
  brief: ContentBriefDTO;
  briefPrompt: string;
}

export type ContentImageStrategy = "USE_EXISTING" | "ENHANCE_EXISTING" | "GENERATE_NEW";
