"use client";

import { useMemo } from "react";
import { Joyride, type Step as JoyrideStep } from "react-joyride";

import { targetSelector } from "@/lib/walkthroughs/runtime";
import { CoachmarkPanel } from "./coachmark";
import { Spotlight } from "./spotlight";
import { TourTooltip, type TourTooltipData } from "./tour-tooltip";
import type { TourStageProps } from "./tour-stage.types";
export type { TourStageProps, TourStepState } from "./tour-stage.types";

export function TourStage({
  step,
  state,
  rect,
  stepIndex,
  totalSteps,
  needsNavigation,
  blocked,
  fulfilled,
  routeLabel,
  onPrimary,
  onBack,
  onSkip,
  onClose,
  primaryLabel,
}: TourStageProps) {
  const anchored = state === "found" || state === "targetless";

  const joyrideSteps = useMemo<JoyrideStep[]>(() => {
    const data: TourTooltipData = {
      step,
      handlers: { onPrimary, onBack, onSkip, onClose, blocked, fulfilled, primaryLabel },
    };
    return [
      {
        target: state === "found" && step.target ? targetSelector(step.target) : "body",
        content: <></>,
        placement: step.placement ?? "auto",
        hideOverlay: true,
        skipBeacon: true,
        disableFocusTrap: true,
        dismissKeyAction: false,
        overlayClickAction: false,
        blockTargetInteraction: false,
        spotlightPadding: 6,
        scrollOffset: 24,
        scrollDuration: 320,
        zIndex: 100,
        floatingOptions: { hideArrow: true },
        data,
      },
    ];
  }, [step, state, onPrimary, onBack, onSkip, onClose, blocked, fulfilled, primaryLabel]);

  if (!anchored) {
    return (
      <CoachmarkPanel
        step={step}
        placement={step.placement}
        rect={null}
        stepIndex={stepIndex}
        totalSteps={totalSteps}
        needsNavigation={needsNavigation}
        blocked={blocked}
        fulfilled={fulfilled}
        routeLabel={routeLabel}
        onPrimary={onPrimary}
        onBack={onBack}
        onSkip={onSkip}
        onClose={onClose}
        primaryLabel={primaryLabel}
      />
    );
  }

  return (
    <>
      <Spotlight
        rect={state === "found" ? rect : null}
        placement={step.placement}
      />
      <Joyride
        run
        stepIndex={0}
        steps={joyrideSteps}
        tooltipComponent={TourTooltip}
        scrollToFirstStep={false}
      />
    </>
  );
}