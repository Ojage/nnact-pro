import type { Ionicons } from "@expo/vector-icons";

export type AppSearchColors = {
  background: string;
  surface: string;
  card: string;
  border: string;
  borderLight: string;
  foreground: string;
  mutedForeground: string;
  dimForeground: string;
  primary: string;
  primaryMuted: string;
  onEmphasis: string;
};

export type AppSearchFonts = {
  regular: string;
  medium: string;
  semibold: string;
  bold: string;
};

export type CategoryIcon = {
  name: keyof typeof Ionicons.glyphMap;
  color: string;
  background: string;
};
