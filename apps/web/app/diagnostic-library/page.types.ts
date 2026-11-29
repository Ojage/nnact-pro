// ── Step editor (create + edit) ────────────────────────────────────────
export interface StepFormState {
  stepKey: string;
  publicLabel: string;
  stepType: string;
  mode: string;
  purpose: string;
  safetyState: string;
  powerState: string;
  powerStateCustom: string;
  operatingCondition: string;
  operatingConditionCustom: string;
  meterMode: string;
  meterModeCustom: string;
  point1Label: string;
  point1Endpoint: string;
  point2Label: string;
  point2Endpoint: string;
  connector: string;
  pin: string;
  wireColor: string;
  expectedText: string;
  unit: string;
  unitCustom: string;
  passInterpretation: string;
  failInterpretation: string;
  accessibilityNote: string;
  validationStatus: string;
}
