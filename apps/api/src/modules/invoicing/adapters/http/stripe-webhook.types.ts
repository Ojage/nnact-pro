export interface CheckoutSessionPayload {
  id?: string;
  metadata?: { invoiceId?: string; orgId?: string };
  amount_total?: number | null;
  payment_status?: string;
}
