/**
 * Estimate lifecycle rules shared by staff routes, the customer portal and
 * portal links. Pure: no database or HTTP, so they are unit-tested directly.
 */
export type EstimateLifecycle = "draft" | "sent" | "approved" | "declined" | "expired";

/** Sum of an option's line totals, in the estimate's currency minor units. */
export function estimateOptionTotal(lines: { quantity: number; unitPrice: number }[]) {
  return lines.reduce((sum, line) => sum + line.quantity * line.unitPrice, 0);
}

export function nextEstimateLifecycle(
  status: EstimateLifecycle,
  selectedOptionId: string | null,
  requestedOptionId: string,
): "approved" {
  if (status === "approved") {
    if (selectedOptionId === requestedOptionId) return "approved";
    throw new Error("estimate was already approved with a different option");
  }
  if (status === "declined") throw new Error("declined estimates cannot be approved");
  if (status === "expired") throw new Error("expired estimates cannot be approved");
  if (status === "draft") throw new Error("estimate must be sent before approval");
  return "approved";
}

export function assertEstimateApprovalAllowed(
  input: {
    status: EstimateLifecycle;
    expiresAt: Date | null;
    signatureRequired: boolean;
    signatureName?: string;
  },
  now = new Date(),
) {
  if (input.status === "expired" || (input.expiresAt && input.expiresAt.getTime() < now.getTime())) {
    throw new Error("estimate expired");
  }
  if (input.signatureRequired && !input.signatureName?.trim()) throw new Error("customer signature is required");
}
