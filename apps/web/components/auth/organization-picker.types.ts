import type { MembershipOption } from "@/lib/api";

export interface OrganizationPickerProps {
  memberships: MembershipOption[];
  /** The membership in use now, marked as current. */
  currentMembershipId?: string | null;
  /** Called with the chosen membership; rejects with a message to show. */
  onChoose: (membershipId: string) => Promise<void>;
}
