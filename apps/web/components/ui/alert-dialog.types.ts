import type * as React from "react";
import type * as AlertDialogPrimitive from "@radix-ui/react-alert-dialog";

export type AlertDialogContentProps = React.ComponentPropsWithoutRef<
  typeof AlertDialogPrimitive.Content
> & {
  overlayClassName?: string;
};
