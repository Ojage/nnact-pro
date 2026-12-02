export interface LoadingStateProps {
  label?: string;
  hint?: string;
  onCancel?: () => void;
  delayed?: boolean;
  className?: string;
}
