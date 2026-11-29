import type { ImageSourcePropType } from "react-native";

export type FieldCarouselSlide = {
  id: string;
  eyebrow: string;
  title: string;
  description: string;
  image: ImageSourcePropType;
  badge?: string;
};
