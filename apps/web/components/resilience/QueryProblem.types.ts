export interface QueryProblemProps {
  error?: unknown;
  message?: string;
  title?: string;
  onRetry?: () => void;
  retrying?: boolean;
  className?: string;
}
