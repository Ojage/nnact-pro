import type { TextInputProps } from "react-native";

/** Minimal color contract — satisfied by both mobile app palettes. */
export type PasswordInputColors = {
  foreground: string;
  mutedForeground: string;
  dimForeground: string;
  border: string;
  primary: string;
  primaryMuted: string;
  focus: string;
  success: string;
  warning: string;
  danger: string;
  surfaceMuted: string;
  onEmphasis: string;
  borderLight: string;
};

export type PasswordInputProps = {
  colors: PasswordInputColors;
  fonts?: { medium: string; semibold: string; bold: string };
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  error?: string;
  hint?: string;
  /** Login: password. Signup: new-password */
  autoComplete?: "password" | "new-password" | "off";
  /** Show strength meter + requirement checklist (signup flows). */
  showStrength?: boolean;
  disabled?: boolean;
  onSubmitEditing?: TextInputProps["onSubmitEditing"];
  returnKeyType?: TextInputProps["returnKeyType"];
  testID?: string;
};
