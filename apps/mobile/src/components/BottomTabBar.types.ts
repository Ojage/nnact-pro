import type { Ionicons } from "@expo/vector-icons";

export type TabId = "today" | "jobs" | "diagnostics" | "office" | "account";

export type StaffRole = "owner" | "dispatcher" | "secretary" | "technician";

export type TabConfig = {
  id: TabId;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  iconActive: keyof typeof Ionicons.glyphMap;
  /** Stub only: set to true to hide from the default technician tab set. */
  officeOnly?: boolean;
};
