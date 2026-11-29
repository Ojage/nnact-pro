// ============================================================================
// Types
// ============================================================================
export type DownloadFormat = 'PDF' | 'Excel' | 'XBRL' | 'CSV' | 'XML' | 'JSON';

export interface DownloadReportButtonProps {
  onDownload: (format: DownloadFormat) => void | Promise<void>;
  formats?: DownloadFormat[];
  size?: 'sm' | 'default';
  label?: string;
  disabled?: boolean;
  className?: string;
}
