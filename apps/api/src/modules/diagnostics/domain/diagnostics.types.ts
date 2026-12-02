export type DiagnosticSessionStatus =
  | "not_started"
  | "identification_required"
  | "workflow_ready"
  | "testing"
  | "blocked"
  | "inconclusive"
  | "diagnosed"
  | "escalated"
  | "under_review"
  | "completed";

export interface PublishableStepInput {
  publicLabel?: string | null;
  stepType: "check" | "decision" | "reference" | "stop";
  meterMode?: string | null;
  point1Label?: string | null;
  point2Label?: string | null;
  operatingCondition?: string | null;
  expectedText?: string | null;
  validationStatus?: string | null;
}
