import type { ComponentProps } from "react";
import type { LucideIcon } from "lucide-react";

export type ToolbarButtonProps = ComponentProps<"button"> & { icon?: LucideIcon; spinning?: boolean };
