import type { ReactNode } from "react";

export interface AutocompleteOption<T = unknown> {
  id: string;
  label: string;
  value: string;
  data?: T;
  subtitle?: string;
  badge?: string;
}

export interface AutocompleteInputProps<T = unknown> {
  value: string;
  onChange: (value: string, option?: AutocompleteOption<T>) => void;
  onSearch: (query: string) => Promise<AutocompleteOption<T>[]>;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  inputClassName?: string;
  dropdownClassName?: string;
  optionClassName?: string;
  leadingIcon?: ReactNode;
  renderOption?: (option: AutocompleteOption<T>) => React.ReactNode;
  minQueryLength?: number;
  debounceMs?: number;
  emptyMessage?: string;
  loadingMessage?: string;
}
