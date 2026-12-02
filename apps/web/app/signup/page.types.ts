import type { ReactNode, Ref } from "react";

export interface FieldProps {
  id: string;
  label: string;
  /** When the step's heading is the visible label, the input points at it. */
  labelledBy?: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  error?: string;
  size?: "large" | "small";
  type?: string;
  autoComplete?: string;
  inputMode?: "text" | "tel" | "email" | "numeric";
  placeholder?: string;
  inputRef?: Ref<HTMLInputElement>;
  trailing?: ReactNode;
}
