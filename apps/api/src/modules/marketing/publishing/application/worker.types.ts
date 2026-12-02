import type { PublishingProviderRegistry } from "../registry.js";
import type { MediaProviderPort } from "../ports/index.js";
import type { DbPublicationRepository } from "../infra/publication-repo.js";

export interface WorkerDeps {
  registry: PublishingProviderRegistry;
  media: MediaProviderPort;
  publicationRepo?: DbPublicationRepository;
}

export interface WorkerSummary {
  processed: number;
  succeeded: number;
  failed: number;
  promoted: number;
}
