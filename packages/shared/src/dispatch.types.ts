import type { DISPATCH_SUGGESTION_OUTCOMES, DISPATCH_SUGGESTION_STATES, dispatchCandidateSchema, dispatchEligibleJobSchema, dispatchOutcomeRequestSchema, dispatchRankedCandidateSchema, dispatchRankingInputSchema, dispatchRankingTechnicianSchema, dispatchReasonsOutputSchema, dispatchReasonsRequestSchema, dispatchRejectRequestSchema, dispatchScoreFactorSchema, dispatchSuggestionDTOSchema, dispatchSuggestionWriteSchema } from "./dispatch.js";
import type { z } from "zod";

export type DispatchSuggestionState = (typeof DISPATCH_SUGGESTION_STATES)[number];

export type DispatchSuggestionOutcome = (typeof DISPATCH_SUGGESTION_OUTCOMES)[number];

export type DispatchScoreFactor = z.infer<typeof dispatchScoreFactorSchema>;

export type DispatchCandidate = z.infer<typeof dispatchCandidateSchema>;

export type DispatchRankedCandidate = z.infer<typeof dispatchRankedCandidateSchema>;

export type DispatchEligibleJob = z.infer<typeof dispatchEligibleJobSchema>;

export type DispatchRankingTechnician = z.infer<typeof dispatchRankingTechnicianSchema>;

export type DispatchRankingInput = z.infer<typeof dispatchRankingInputSchema>;

export type DispatchReasonsRequest = z.infer<typeof dispatchReasonsRequestSchema>;

export type DispatchReasonsOutput = z.infer<typeof dispatchReasonsOutputSchema>;

export type DispatchSuggestionWrite = z.infer<typeof dispatchSuggestionWriteSchema>;

export type DispatchSuggestionDTO = z.infer<typeof dispatchSuggestionDTOSchema>;

export type DispatchOutcomeRequest = z.infer<typeof dispatchOutcomeRequestSchema>;

export type DispatchRejectRequest = z.infer<typeof dispatchRejectRequestSchema>;
