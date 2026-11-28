"use client";

import { useTheme } from "../ThemeProvider";
import { Toaster as Sonner, ToasterProps } from "sonner";

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme } = useTheme();
  const sonnerTheme: ToasterProps["theme"] = theme;

  return (
    <Sonner
      theme={sonnerTheme}
      className="toaster group"
      gap={8}
      offset={16}
      style={
        {
          "--normal-bg": "var(--shell-panel)",
          "--normal-text": "var(--fg)",
          "--normal-border": "var(--shell-border)",
          "--success-bg": "var(--shell-panel)",
          "--success-text": "#188038",
          "--success-border": "var(--shell-border)",
          "--error-bg": "var(--shell-panel)",
          "--error-text": "#d93025",
          "--error-border": "var(--shell-border)",
          "--warning-bg": "var(--shell-panel)",
          "--warning-text": "#b06000",
          "--warning-border": "var(--shell-border)",
          "--info-bg": "var(--shell-panel)",
          "--info-text": "#1a73e8",
          "--info-border": "var(--shell-border)",
          "--border-radius": "6px",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast:
            "rounded-[6px]! border! border-[var(--shell-border)]! bg-[var(--shell-panel)]! px-3! py-2! text-xs! shadow-[0_2px_8px_rgba(60,64,67,0.18)]! dark:shadow-[0_2px_10px_rgba(0,0,0,0.45)]!",
          title: "text-xs! font-medium! leading-4!",
          description: "text-[11px]! leading-4! text-[var(--fg-muted)]!",
          actionButton:
            "rounded-[4px]! bg-[#1a73e8]! px-2! py-1! text-xs! font-medium! text-white! dark:bg-[#8ab4f8]! dark:text-[#202124]!",
          cancelButton:
            "rounded-[4px]! bg-transparent! px-2! py-1! text-xs! font-medium! text-[var(--fg-muted)]! hover:bg-[var(--shell-hover)]!",
          closeButton: "border-[var(--shell-border)]! bg-[var(--shell-panel)]! text-[var(--fg-muted)]!",
          icon: "shrink-0!",
          success: "text-[#188038]! dark:text-[#81c995]!",
          error: "text-[#d93025]! dark:text-[#f28b82]!",
          warning: "text-[#b06000]! dark:text-[#fdd663]!",
          info: "text-[#1a73e8]! dark:text-[#8ab4f8]!",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
