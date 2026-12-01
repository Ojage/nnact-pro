export interface BranchDTO {
  id: string;
  name: string;
  isDefault: boolean;
  code: string | null;
  status: "active" | "inactive";
}
