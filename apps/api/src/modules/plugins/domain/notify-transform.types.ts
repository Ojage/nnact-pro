export type NotifyTransform = "slack" | "discord" | "ntfy";

export interface DeliveryRequest {
  headers: Record<string, string>;
  body: string;
}
