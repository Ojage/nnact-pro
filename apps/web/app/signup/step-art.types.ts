import type { LucideIcon } from "lucide-react";

export interface ArtTile {
  icon: LucideIcon;
  /** Tile edge, px. */
  size: number;
  /** Position inside the panel, percent of its box. */
  top: number;
  left: number;
  rotate: number;
}

export type ArtScene = "account" | "company" | "branch" | "review" | "done";
