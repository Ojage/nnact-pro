import type { LucideIcon } from "lucide-react";
import type { BusinessSettingsDTO } from "@/lib/api";

export type Tab = "company" | "hours" | "areas" | "branches" | "invoice" | "estimate" | "payments" | "taxes" | "messages" | "numbering" | "portal" | "currency" | "sms" | "team";

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: string;
  title: string | null;
  about: string | null;
  profilePictureUrl: string | null;
}

export interface SettingsProps {
  settings: BusinessSettingsDTO;
  updateSettings: (settings: BusinessSettingsDTO) => void;
}

export interface TabMeta {
  id: Tab;
  label: string;
  description: string;
  icon: LucideIcon;
  keywords: string[];
}
