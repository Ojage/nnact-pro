export type { EventPayloads, InvoiceCreatedPayload, InvoicePaidPayload, JobCreatedPayload, PaymentReceivedPayload, PluginEventEnvelope, PluginEventKind } from "./events.types.js";

// The event contract shared by the OFP server (emitter) and plugins (receivers).
// `PLUGIN_EVENTS` is the canonical list a manifest may subscribe to; the server
// imports it too so the two never drift.

export const PLUGIN_EVENTS = [
  "job.created",
  "job.updated",
  "invoice.created",
  "invoice.paid",
  "payment.received",
  "customer.created",
  "estimate.accepted",
] as const;

