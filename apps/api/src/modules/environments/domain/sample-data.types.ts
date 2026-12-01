export interface SampleCustomer {
  key: string;
  name: string;
  phone: string;
  company: string | null;
  address: string;
  notes: string | null;
}

export interface SampleEquipment {
  customerKey: string;
  type: string;
  make: string;
  model: string;
  capacity: string | null;
  serialNumber: string;
}

export interface SampleLine {
  description: string;
  quantity: number;
  /** Integer cents (amount x 100). */
  unitPrice: number;
  unitCost: number;
}

export interface SampleJob {
  key: string;
  customerKey: string;
  title: string;
  description: string;
  status: "lead" | "scheduled" | "in_progress" | "completed" | "canceled";
  serviceCategory: string;
  town: string;
  /** Days from today; negative is in the past. */
  scheduledInDays: number | null;
  assignToTechnician: boolean;
  lines: SampleLine[];
  invoice: { status: "draft" | "sent" | "paid"; paidCash: boolean } | null;
  estimate: boolean;
}

export interface SampleDataset {
  customers: SampleCustomer[];
  equipment: SampleEquipment[];
  jobs: SampleJob[];
}
