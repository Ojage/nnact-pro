import type * as React from "react";

export type FormSelectOption = {
  value: string;
  label: React.ReactNode;
  disabled?: boolean;
};

export type FormSelectProps = {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  options: FormSelectOption[];
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  triggerClassName?: string;
  size?: "sm" | "default";
  /** When true, adds a selectable empty option mapped to `""`. */
  allowEmpty?: boolean;
  emptyLabel?: string;
  /** When true, renders a native `<select>` instead of the Radix dropdown. */
  native?: boolean;
  /** Accessible name for the control, overriding any associated label. */
  ariaLabel?: string;
};
