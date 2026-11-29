import type React from "react";
import type { Avatar } from "./avatar";

export interface GitHubAvatarProps
  extends Omit<React.ComponentProps<typeof Avatar>, 'title'> {
  name?: string;
  src?: string;
  size?: number | string;
  alt?: string;
  square?: boolean;
  variant?: 'default' | 'subtle' | 'vibrant';
}

// GitHub-style avatar group
export interface GitHubAvatarGroupProps {
  children: React.ReactNode;
  max?: number;
  size?: number;
  className?: string;
}
