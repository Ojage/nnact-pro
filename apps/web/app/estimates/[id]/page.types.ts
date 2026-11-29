export type ConfirmAction = "sent" | "decline" | "approve" | null;

export type LineModal = { mode: "add" } | { mode: "edit"; lineId: string } | null;
