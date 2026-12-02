export type InboundProcessResult =
  | { status: "duplicate" }
  | { status: "processed"; threadId: string; messageId: string }
  | { status: "ignored"; reason: string };
