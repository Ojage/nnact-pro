import type * as React from "react";
import type * as DialogPrimitive from "@radix-ui/react-dialog";

export type DialogContentProps = React.ComponentProps<typeof DialogPrimitive.Content> & {
  overlayClassName?: string;
};
