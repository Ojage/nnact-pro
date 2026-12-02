export interface FileUploadProps {
  value?: File[];
  onChange: (files: File[]) => void;
  accept?: string;
  multiple?: boolean;
  placeholder?: string;
  maxFiles?: number;
  disabled?: boolean;
}
