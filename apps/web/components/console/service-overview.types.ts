import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export type QuickAction = { label: string; href: string; icon: LucideIcon };

export type LearnLink = { label: string; href?: string; onClick?: () => void };

export type ProductTile = { href: string; icon: LucideIcon; name: string; description: string; meta?: string };

export type ResourceRow = { id: string; href: string; primary: string; secondary?: ReactNode; trailing?: ReactNode; status?: ReactNode };
