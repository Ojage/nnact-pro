/**
 * Estimate lifecycle rules shared by staff routes, the customer portal and
 * portal links. Pure: no database or HTTP, so they are unit-tested directly.
 */
export type EstimateLifecycle = "draft" | "sent" | "approved" | "declined" | "expired";
