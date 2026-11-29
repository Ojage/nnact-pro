import type { toast } from "sonner";

export type ToastOptions = Parameters<typeof toast.error>[1];

export type ResilienceToastKind = "success" | "error" | "warning" | "info";
