export type ArtScene = "account" | "company" | "branch" | "review" | "done";

export interface ArtImage {
  src: string;
  width: number;
  height: number;
  /** Landscape scenes are shown whole; portrait ones fill the panel. */
  fit: "cover" | "contain";
}
