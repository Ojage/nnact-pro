import type { ImageSourcePropType } from "react-native";

export type HeroCarouselSlide = {
  id: string;
  eyebrow: string;
  title: string;
  description: string;
  image: ImageSourcePropType;
  badge?: string;
};
