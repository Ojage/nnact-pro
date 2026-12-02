export interface SemanticHit {
  kind: "fault" | "procedure" | "part";
  id: string;
  equipmentModelId: string | null;
  title: string;
  snippet: string;
  score: number;
}

// ── Index building ────────────────────────────────────────────────────
export interface IndexItem {
  kind: "fault" | "procedure" | "part";
  id: string;
  equipmentModelId: string | null;
  title: string;
  text: string;
}
