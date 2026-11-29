import type { BusinessSettingsDTO } from "@/lib/api";

export interface EditorProps {
  settings: BusinessSettingsDTO;
  updateSettings: (next: BusinessSettingsDTO) => void;
  companyName: string;
}
