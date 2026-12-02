export interface DocumentPreviewVariant {
  id: string;
  label: string;
  html: string;
}

export interface DocumentPreviewItem {
  id: string;
  label: string;
  html: string;
  variants?: DocumentPreviewVariant[];
}
