import type { Ionicons } from "@expo/vector-icons";

export type TabId = "home" | "services" | "activity" | "account";

export type TabConfig = {
  id: TabId;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  iconActive: keyof typeof Ionicons.glyphMap;
};
