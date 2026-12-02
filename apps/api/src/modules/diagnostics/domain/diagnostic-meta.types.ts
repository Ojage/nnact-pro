// Canonical authoring vocabulary for the Diagnostic Library. Kept server-side
// so a single source of truth drives both API validation and the meta endpoint
// that powers the authoring UI's pickers and step templates.
export interface MetaOption {
  value: string;
  label: string;
}

export interface StepTemplate {
  key: string;
  name: string;
  description: string;
  stepType: "check" | "decision" | "reference" | "stop";
  mode: "field" | "guided" | "both";
  meterMode?: string;
  powerState?: string;
  operatingCondition?: string;
  point1Label?: string;
  point2Label?: string;
  connector?: string;
  pin?: string;
  unit?: string;
  expectedText?: string;
  passInterpretation?: string;
  failInterpretation?: string;
  accessibilityNote?: string;
}
