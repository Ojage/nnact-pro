export interface SenderHealthRow {
  senderId: string;
  displayName: string;
  email: string;
  verificationState: string;
  coldApproved: boolean;
  sent30d: number;
  failed30d: number;
  blocked30d: number;
  bounceSignals: number;
  alerts: string[];
}
