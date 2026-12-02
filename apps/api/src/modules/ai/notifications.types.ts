// Notifications — operator alerts via NTFY_URL push (and a console fallback).
// Used for slot failures, provider failures, budget alarms, the weekly digest,
// and critical health. Never includes API keys or content bodies.
export type NotifyKind = "slot_succeeded" | "slot_failed" | "provider_failed" | "budget_alarm" | "weekly_digest" | "health_critical";
