export type ArtScene = "account" | "company" | "branch" | "review" | "done";

export interface ArtImage {
  /** The still WebP: shown first, and the only art when motion is reduced. */
  src: string;
  /** The Lottie animation for the same scene. */
  animation: string;
  width: number;
  height: number;
  /** Landscape scenes are shown whole; portrait ones fill the panel. */
  fit: "cover" | "contain";
}

/** The parts of a Lottie file the player reads before handing it to lottie-web. */
export interface LottieMarker {
  tm: number;
  cm: string;
  dr: number;
}

export interface LottieDocument {
  op: number;
  markers?: LottieMarker[];
}
