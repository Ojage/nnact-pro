"use client";

import Image from "next/image";
import type { ArtImage, ArtScene } from "./step-art.types";

/**
 * The illustration panel on the far right of company sign-up, one scene per
 * step: original NNACT Pro vector art in the brand palette, rendered to WebP
 * at 2x (sources and render steps in scripts/brand/signup-art). Decorative:
 * hidden from assistive technology and on narrow screens.
 */
const SCENES: Record<ArtScene, ArtImage> = {
  account: { src: "/brand/signup/signup-account.webp", width: 1640, height: 2050, fit: "cover" },
  company: { src: "/brand/signup/signup-company.webp", width: 1640, height: 2050, fit: "cover" },
  branch: { src: "/brand/signup/signup-branch.webp", width: 1640, height: 2050, fit: "cover" },
  review: { src: "/brand/signup/signup-review.webp", width: 1640, height: 2050, fit: "cover" },
  done: { src: "/brand/signup/signup-done.webp", width: 1640, height: 2050, fit: "cover" },
};

export function StepArt({ scene }: { scene: ArtScene }) {
  const art = SCENES[scene];
  return (
    <aside aria-hidden="true" className="onboard-art">
      <Image
        key={scene}
        src={art.src}
        alt=""
        fill
        priority={scene === "account"}
        sizes="(min-width: 1100px) 34vw, 0px"
        // Already a 2x WebP; re-encoding would only blur it.
        unoptimized
        className="onboard-art-image"
        style={{ objectFit: art.fit }}
      />
    </aside>
  );
}
