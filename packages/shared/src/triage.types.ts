import type { z } from "zod";
import type { triagePrioritySchema, triageSuggestionDTOSchema, triageSuggestionWriteSchema } from "./triage.js";

export type TriagePriority = z.infer<typeof triagePrioritySchema>;

export type TriageSuggestionWrite = z.infer<typeof triageSuggestionWriteSchema>;

export type TriageSuggestionDTO = z.infer<typeof triageSuggestionDTOSchema>;
