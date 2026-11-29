import type { SponsorConfig, SponsorSlotConfig, SponsorSurface } from "./sponsors.types.js";
export type { SponsorConfig, SponsorSlotConfig, SponsorSurface } from "./sponsors.types.js";

export function pickSponsorSlot(
  config: SponsorConfig,
  surface: SponsorSurface,
  trade = "all",
  region = "default",
): SponsorSlotConfig | null {
  if (!config.enabled || config.placementPolicy === "disabled") return null;
  return (
    config.slots.find(
      (slot) =>
        slot.active &&
        slot.surface === surface &&
        (slot.trade === trade || slot.trade === "all") &&
        (slot.region === region || slot.region === "default"),
    ) ?? null
  );
}
