export interface BranchDetailDTO {
  /** Readable public id used in URLs and API calls. */
  id: string;
  name: string;
  code: string | null;
  isDefault: boolean;
  status: "active" | "inactive";
  address: string | null;
  city: string | null;
  latitude: number | null;
  longitude: number | null;
  phone: string | null;
  email: string | null;
  manager: { id: string; name: string } | null;
  settings: Record<string, unknown>;
  /** People who work here: everyone with all-branch access plus this branch's members. */
  staffCount: number;
  createdAt: string;
}

export interface BranchStaffDTO {
  id: string;
  name: string;
  role: string;
  branchAccess: "all" | "specific";
}

export interface BranchSummaryDTO {
  branchId: string;
  name: string;
  status: "active" | "inactive";
  openJobs: number;
  completedJobs30d: number;
  /** Integer cents (amount x 100), like every money column; format with formatMoney. */
  invoicedTotal: number;
  paidTotal: number;
}
