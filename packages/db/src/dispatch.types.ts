import type { dispatchSuggestions, technicianProfiles, technicianSkills } from "./dispatch.js";

export type DispatchTechnicianSkillKind = "skill" | "certification" | "specialty";

export type TechnicianProfile = typeof technicianProfiles.$inferSelect;

export type TechnicianSkill = typeof technicianSkills.$inferSelect;

export type DispatchSuggestion = typeof dispatchSuggestions.$inferSelect;
