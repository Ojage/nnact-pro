import type { PublishingProviderRegistry } from "../registry.js";
import type { MediaProviderPort } from "../ports/index.js";
import type { ChannelPublicationDTO, PublishingChannel } from "@nnact/shared";
import type { ContentTransitionTarget } from "./content-status.js";

export interface PublishUseCaseDeps {
  registry: PublishingProviderRegistry;
  media: MediaProviderPort;
}

export interface PublishNowInput {
  orgId: string;
  contentId: string;
  actorId: string;
  channels: PublishingChannel[];
  scheduledAt?: Date | null;
}

export interface PublishOutcome {
  contentId: string;
  status: ContentTransitionTarget;
  publications: ChannelPublicationDTO[];
}
