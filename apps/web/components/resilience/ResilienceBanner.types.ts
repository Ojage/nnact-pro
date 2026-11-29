export type ResilienceBannerKind = "offline" | "degraded" | "rate-limited" | "slow";

export interface ResilienceBannerProps {
  kind: ResilienceBannerKind;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
  onDismiss?: () => void;
  className?: string;
}
