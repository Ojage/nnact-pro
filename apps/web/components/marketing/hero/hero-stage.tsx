"use client";

import { useEffect, useRef } from "react";
import styles from "./hero.module.css";
import type { HeroStageProps } from "./hero-stage.types";

/**
 * The light hero surface. A soft brand-yellow glow and a dot grid follow the
 * pointer. Both are purely decorative layers under the content: everything
 * stays readable and reachable without them, and they never intercept clicks.
 */
export function HeroStage({ children, className }: HeroStageProps) {
  const stage = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    let frame = 0;
    let latest: PointerEvent | null = null;
    const update = () => {
      frame = 0;
      if (!latest) return;
      // Measured per frame, not cached: the hero moves as the page scrolls.
      const rect = element.getBoundingClientRect();
      element.style.setProperty("--mouse-x", `${latest.clientX - rect.left}px`);
      element.style.setProperty("--mouse-y", `${latest.clientY - rect.top}px`);
    };
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      latest = event;
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    element.addEventListener("pointermove", onMove);
    return () => {
      element.removeEventListener("pointermove", onMove);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <section ref={stage} className={`${styles.stage} ${className ?? ""}`}>
      <div aria-hidden="true" className={styles.glow} />
      <div aria-hidden="true" className={styles.dots} />
      {children}
    </section>
  );
}
