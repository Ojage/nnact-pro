export interface OtpRequestResult {
  sent: boolean;
  devCode?: string;
  message?: string;
}

/** One organization a person may work in. */
export interface MembershipOptionDTO {
  membershipId: string;
  role: string;
  org: { id: string; name: string; publicId: string };
}

/** Sign-in succeeded but the person belongs to several organizations. */
export interface OrganizationChoiceDTO {
  organizationRequired: true;
  memberships: MembershipOptionDTO[];
  selectionToken: string;
}
