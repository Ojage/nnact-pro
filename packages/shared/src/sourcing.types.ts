import type { z } from "zod";
import type { sourcingCandidateSchema, sourcingSuggestionDTOSchema, sourcingSuggestionWriteSchema } from "./sourcing.js";

export type SourcingSuggestionWrite = z.infer<typeof sourcingSuggestionWriteSchema>;

export type SourcingSuggestionDTO = z.infer<typeof sourcingSuggestionDTOSchema>;

export type SourcingCandidate = z.infer<typeof sourcingCandidateSchema>;
