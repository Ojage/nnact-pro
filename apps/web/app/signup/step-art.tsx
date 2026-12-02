"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { AnimationItem } from "lottie-web";
import type { ArtImage, ArtScene, LottieDocument } from "./step-art.types";

/**
 * The illustration panel on the far right of company sign-up, one scene per
 * step: original NNACT Pro vector art in the brand palette. Each scene is a
 * Lottie animation that plays a slow story once, then settles into a calm
 * loop. The matching still WebP shows first and stays as the only art when
 * the visitor prefers reduced motion. Sources and render steps live in
 * scripts/brand/signup-art. Decorative: hidden from assistive technology and
 * on narrow screens.
 */
const SCENES: Record<ArtScene, ArtImage> = {
  account: { src: "/brand/signup/signup-account.webp", animation: "/brand/signup/signup-account.json", width: 1640, height: 2050, fit: "cover" },
  company: { src: "/brand/signup/signup-company.webp", animation: "/brand/signup/signup-company.json", width: 1640, height: 2050, fit: "cover" },
  branch: { src: "/brand/signup/signup-branch.webp", animation: "/brand/signup/signup-branch.json", width: 1640, height: 2050, fit: "cover" },
  review: { src: "/brand/signup/signup-review.webp", animation: "/brand/signup/signup-review.json", width: 1640, height: 2050, fit: "cover" },
  done: { src: "/brand/signup/signup-done.webp", animation: "/brand/signup/signup-done.json", width: 1640, height: 2050, fit: "cover" },
};

/** Below 1 the animations run slower than authored: calm, never busy. */
const PLAYBACK_SPEED = 0.8;

export function StepArt({ scene }: { scene: ArtScene }) {
  const art = SCENES[scene];
  const stage = useRef<HTMLDivElement | null>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    setPlaying(false);
    const container = stage.current;
    if (!container) return;
    // WHY: people who turn off motion keep the still image, which is the
    // animation's resting frame.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // The panel is hidden below 1100px; don't download or run animations nobody sees.
    if (!window.matchMedia("(min-width: 1100px)").matches) return;

    let cancelled = false;
    let animation: AnimationItem | null = null;
    void (async () => {
      try {
        const [{ default: lottie }, response] = await Promise.all([
          // CONSTRAINT: the light build has no expression engine, so it needs no eval under the page's CSP.
          import("lottie-web/build/player/lottie_light"),
          fetch(art.animation),
        ]);
        if (!response.ok) return;
        const data = (await response.json()) as LottieDocument;
        if (cancelled) return;
        const intro = data.markers?.find((marker) => marker.cm === "intro");
        const introEnd = intro ? intro.tm + intro.dr : data.op;
        animation = lottie.loadAnimation({
          container,
          renderer: "svg",
          loop: false,
          autoplay: false,
          animationData: data,
          rendererSettings: { preserveAspectRatio: "xMidYMid slice" },
        });
        animation.setSpeed(PLAYBACK_SPEED);
        animation.addEventListener("DOMLoaded", () => {
          if (cancelled || !animation) return;
          setPlaying(true);
          animation.playSegments([0, introEnd], true);
        });
        animation.addEventListener("complete", () => {
          if (cancelled || !animation || introEnd >= data.op) return;
          // After the story, loop the calm segment forever.
          animation.loop = true;
          animation.playSegments([introEnd, data.op], true);
        });
      } catch {
        // The still image stays; the animation is decoration only.
      }
    })();

    return () => {
      cancelled = true;
      animation?.destroy();
    };
  }, [art.animation]);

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
        data-hidden={playing ? "true" : undefined}
        style={{ objectFit: art.fit }}
      />
      <div ref={stage} className="onboard-art-motion" data-playing={playing ? "true" : undefined} />
    </aside>
  );
}
