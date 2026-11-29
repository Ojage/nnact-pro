export type Tab = "overview" | "assets" | "visits";

export type EquipmentRow = {
  id: string;
  customerId: string;
  type: string;
  make?: string | null;
  model?: string | null;
  serialNumber?: string | null;
};
