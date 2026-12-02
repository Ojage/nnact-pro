import type { AGENT_LANGUAGES, AGENT_RUN_TASKS, AGENT_URGENCY, jobDraftQuestionSchema, jobDraftSchema } from "./agent.js";
import type { z } from "zod";

export type AgentLanguage = (typeof AGENT_LANGUAGES)[number];

export type AgentUrgency = (typeof AGENT_URGENCY)[number];

export type JobDraft = z.infer<typeof jobDraftSchema>;

export type JobDraftQuestion = z.infer<typeof jobDraftQuestionSchema>;

export type AgentRunTask = (typeof AGENT_RUN_TASKS)[number];
