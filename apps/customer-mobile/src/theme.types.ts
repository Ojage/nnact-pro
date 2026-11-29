import type { CLOUD_COLORS, light } from "./theme";

export type Palette = typeof light;

export type CloudPalette = { [Key in keyof typeof CLOUD_COLORS]: string };
