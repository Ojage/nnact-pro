import type { ImportKind, ImportMapping } from "@nnact/shared";

export interface ImportActor {
  orgId: string;
  userId: string;
}

export interface ImportRequest {
  kind: ImportKind;
  csv: string;
  mapping?: ImportMapping;
  commit: boolean;
}

export interface PreparedCustomer {
  row: number;
  name: string;
  phone: string | null;
  email: string | null;
  company: string | null;
  address: string | null;
  notes: string | null;
}

export interface PreparedEquipment {
  row: number;
  customerId: string;
  type: string;
  make: string | null;
  model: string | null;
  serialNumber: string | null;
  capacity: string | null;
  notes: string | null;
}
