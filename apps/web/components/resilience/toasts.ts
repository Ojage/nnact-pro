"use client";

import { toast } from "sonner";
import { RESILIENCE_MESSAGES } from "@nnact/shared";
import { resilienceToastMessage } from "@/lib/resilience";

type ToastOptions = Parameters<typeof toast.error>[1];

export type ResilienceToastKind = "success" | "error" | "warning" | "info";

export function resilienceToast(
  kind: ResilienceToastKind,
  message: string,
  options?: ToastOptions,
) {
  if (kind === "success") return toast.success(message, options);
  if (kind === "error") return toast.error(message, options);
  if (kind === "warning") return toast.warning(message, options);
  return toast.info(message, options);
}

export function toastQueryError(error: unknown, options?: ToastOptions) {
  return toast.error(resilienceToastMessage(error), options);
}

export const resilienceToasts = {
  success: (options?: ToastOptions) => resilienceToast("success", RESILIENCE_MESSAGES.success, options),
  error: (error: unknown, options?: ToastOptions) => toastQueryError(error, options),
  warning: (message: string, options?: ToastOptions) => resilienceToast("warning", message, options),
  info: (message: string, options?: ToastOptions) => resilienceToast("info", message, options),
  rateLimited: (options?: ToastOptions) => resilienceToast("warning", RESILIENCE_MESSAGES.rateLimited, options),
  unavailable: (options?: ToastOptions) => resilienceToast("error", RESILIENCE_MESSAGES.unavailable, options),
  offline: (options?: ToastOptions) => resilienceToast("info", RESILIENCE_MESSAGES.offlineCached, options),
  queued: (options?: ToastOptions) => resilienceToast("success", RESILIENCE_MESSAGES.queued, options),
  synced: (options?: ToastOptions) => resilienceToast("success", RESILIENCE_MESSAGES.syncComplete, options),
};
