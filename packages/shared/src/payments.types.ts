import type { z } from "zod";
import type { dueInvoiceSchema, paymentReminderDTOSchema, paymentReminderWriteSchema } from "./payments.js";

export type DueInvoice = z.infer<typeof dueInvoiceSchema>;

export type PaymentReminderWrite = z.infer<typeof paymentReminderWriteSchema>;

export type PaymentReminderDTO = z.infer<typeof paymentReminderDTOSchema>;
