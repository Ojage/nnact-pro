export interface BranchActor {
  orgId: string;
  userId: string;
  role: string;
}

export interface BranchFields {
  name?: string;
  code?: string | null;
  address?: string | null;
  city?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  phone?: string | null;
  email?: string | null;
  managerUserId?: string | null;
  settings?: Record<string, unknown>;
  status?: "active" | "inactive";
}

export interface CreateBranchInput extends BranchFields {
  name: string;
  /** Existing employees with specific-branch access to add to the new branch. */
  staffUserIds?: string[];
}

export type BranchFailure = { ok: false; code: 400 | 403 | 404 | 409; error: string; errorCode: string };
