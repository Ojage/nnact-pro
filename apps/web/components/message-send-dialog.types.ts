export interface MessageSendDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  kind: "invoice" | "estimate";
  documentId: string;
  title: string;
  description?: string;
}
