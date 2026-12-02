import type { VariantProps } from "class-variance-authority";
import type { cardVariants } from "./progress-card";
import type * as React from "react";

export interface UploadProgressCardProps extends VariantProps<typeof cardVariants> {
  fileName: string;
  fileSize: number;
  progress: number;
  icon?: React.ReactNode;
  onCancel: () => void;
  className?: string;
}
