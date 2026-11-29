export interface ArInvoiceLike {
  total: number;
  paid: number;
  /** Invoice issue/sent anchor; when null the invoice ages from `createdAt`. */
  dueAt?: Date | string | null;
  createdAt?: Date | string | null;
}

export interface EstimateLike {
  status: string;
  sentAt?: Date | string | null;
  acceptedAt?: Date | string | null;
}

export interface PaymentLike {
  paidAt?: Date | string | null;
  amount: number;
}
