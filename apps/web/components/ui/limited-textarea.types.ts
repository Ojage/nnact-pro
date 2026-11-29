import type * as React from "react";
import type { Textarea } from "./textarea";

export interface LimitedTextareaProps
  extends Omit<React.ComponentProps<typeof Textarea>, 'maxLength'> {
  maxLength: number;
  showCounter?: boolean;
  counterClassName?: string;
}
