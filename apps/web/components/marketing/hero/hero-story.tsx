"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { HeroDemo } from "./hero-demo";
import { STORY_STEPS } from "./hero-data";
import type { StoryStepId } from "./hero-data.types";
import styles from "./hero.module.css";

/**
 * A technician's day in four steps. On wide screens the steps scroll past a
 * sticky live preview, and whichever step crosses the middle of the viewport
 * drives it; on any screen, choosing a step jumps the preview to it. The
 * preview plays short automatic beats per step, with a Pause control
 * (WCAG 2.2.2), and shows final states only when motion is reduced.
 */
export function HeroStory() {
  const [step, setStep] = useState<StoryStepId>("request");
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const stepRefs = useRef<Array<HTMLLIElement | null>>([]);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  // WHY: a state change, not a scroll-linked effect, so an observer on the
  // middle of the viewport picks the active step instead of a scroll timeline.
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 1024px)");
    if (!wide.matches) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const id = entry.target.getAttribute("data-step") as StoryStepId | null;
          if (id) setStep(id);
        }
      },
      { rootMargin: "-50% 0px -50% 0px" },
    );
    for (const node of stepRefs.current) if (node) observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="mx-auto mt-16 grid w-[min(1180px,calc(100%-32px))] gap-10 pb-24 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-14">
      <div className="lg:order-2">
        <div className="lg:sticky lg:top-24">
          <HeroDemo step={step} paused={paused} reducedMotion={reducedMotion} />
          {!reducedMotion ? (
            <button
              type="button"
              onClick={() => setPaused((value) => !value)}
              className="mt-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-semibold text-[#5f5f5f] outline-none transition-colors hover:bg-[#f3f1ec] hover:text-[#151515] focus-visible:ring-2 focus-visible:ring-[#9c7400]"
            >
              {paused ? <Play className="size-3.5" aria-hidden="true" /> : <Pause className="size-3.5" aria-hidden="true" />}
              {paused ? "Play the demo" : "Pause the demo"}
            </button>
          ) : null}
        </div>
      </div>

      <ol className="grid gap-3 lg:order-1 lg:gap-0" aria-label="A day with NNACT Pro">
        {STORY_STEPS.map((item, index) => {
          const active = item.id === step;
          return (
            <li
              key={item.id}
              ref={(node) => {
                stepRefs.current[index] = node;
              }}
              data-step={item.id}
              data-active={active}
              className={`${styles.step} lg:flex lg:min-h-[68vh] lg:items-center`}
            >
              <button
                type="button"
                onClick={() => setStep(item.id)}
                aria-current={active ? "step" : undefined}
                className="group w-full rounded-2xl p-4 text-left outline-none transition-colors hover:bg-white/70 focus-visible:ring-2 focus-visible:ring-[#9c7400] lg:p-6"
              >
                <span className="flex items-center gap-3">
                  <span
                    className={`${styles.marker} grid size-8 place-items-center rounded-full text-[12px] font-bold ${
                      active ? "bg-[#ffd400] text-[#151515]" : "bg-[#efece5] text-[#6b6b6b]"
                    }`}
                  >
                    {index + 1}
                  </span>
                  <span className="text-[12px] font-bold tabular-nums tracking-[0.08em] text-[#8a6a00]">{item.time}</span>
                </span>
                <span className="mt-3 block text-2xl font-black tracking-[-0.04em] text-[#151515] sm:text-3xl">{item.title}</span>
                <span className="mt-2 block max-w-md text-[15px] leading-7 text-[#5f5f5f]">{item.copy}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
