import type { z } from "zod";
import type { copilotSuggestionDTOSchema, copilotSuggestionWriteSchema } from "./copilot.js";

export type CopilotSuggestionWrite = z.infer<typeof copilotSuggestionWriteSchema>;

export type CopilotSuggestionDTO = z.infer<typeof copilotSuggestionDTOSchema>;
