import type { EnvironmentKind } from "@nnact/shared";

export interface EnvironmentContext {
  environment: EnvironmentKind;
  orgId: string | null;
}

export interface SimulatedEffect {
  kind: "sms" | "email" | "push" | "whatsapp" | "webhook" | "payment" | "publishing" | "campaign";
  summary: string;
}
