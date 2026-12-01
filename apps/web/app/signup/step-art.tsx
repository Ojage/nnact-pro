"use client";

import { BadgeCheck, Building2, ClipboardCheck, GitBranch, KeyRound, MapPin, Rocket, ShieldCheck, Smartphone, Snowflake, Store, UserRound, Wrench } from "lucide-react";
import type { ArtScene, ArtTile } from "./step-art.types";

/**
 * The decorative panel on the far right of company sign-up: tilted tiles
 * outlined in NNACT yellow to orange, a different scene for each step.
 * Purely decorative (hidden from assistive technology and on small screens).
 */
const SCENES: Record<ArtScene, ArtTile[]> = {
  account: [
    { icon: UserRound, size: 150, top: 6, left: 34, rotate: 14 },
    { icon: Smartphone, size: 210, top: 38, left: 2, rotate: -12 },
    { icon: KeyRound, size: 130, top: 74, left: 48, rotate: 20 },
  ],
  company: [
    { icon: Building2, size: 220, top: 8, left: 18, rotate: -10 },
    { icon: Wrench, size: 140, top: 50, left: 52, rotate: 16 },
    { icon: Snowflake, size: 150, top: 72, left: -6, rotate: -18 },
  ],
  branch: [
    { icon: MapPin, size: 170, top: 4, left: 44, rotate: 12 },
    { icon: Store, size: 210, top: 36, left: -4, rotate: -14 },
    { icon: GitBranch, size: 140, top: 76, left: 40, rotate: 22 },
  ],
  review: [
    { icon: ClipboardCheck, size: 220, top: 10, left: 10, rotate: 10 },
    { icon: ShieldCheck, size: 140, top: 56, left: 54, rotate: -16 },
    { icon: BadgeCheck, size: 130, top: 76, left: 2, rotate: 18 },
  ],
  done: [
    { icon: Rocket, size: 230, top: 18, left: 14, rotate: -12 },
    { icon: BadgeCheck, size: 130, top: 4, left: 58, rotate: 16 },
    { icon: Building2, size: 140, top: 70, left: 40, rotate: 14 },
  ],
};

export function StepArt({ scene }: { scene: ArtScene }) {
  return (
    <aside aria-hidden="true" className="onboard-art">
      <div key={scene} className="onboard-art-scene">
        {SCENES[scene].map((tile, index) => {
          const Icon = tile.icon;
          return (
            <div
              key={index}
              className="onboard-tile"
              style={{
                width: tile.size,
                height: tile.size,
                top: `${tile.top}%`,
                left: `${tile.left}%`,
                transform: `rotate(${tile.rotate}deg)`,
                animationDelay: `${index * 70}ms`,
              }}
            >
              <Icon className="onboard-tile-icon" style={{ width: tile.size * 0.42, height: tile.size * 0.42 }} strokeWidth={1.6} />
            </div>
          );
        })}
      </div>
    </aside>
  );
}
