export type EnvironmentKind = "production" | "sandbox";

export interface EnvironmentChoiceDTO {
  current: EnvironmentKind;
  preferred: EnvironmentKind;
  sandboxAvailable: boolean;
}
