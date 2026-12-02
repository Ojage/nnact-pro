#!/usr/bin/env python3
"""Draws the NNACT Pro sign-in landscape as one SVG.

    python3 scripts/brand/signin-art/build_scene.py

Writes apps/web/public/brand/signin/landscape.svg: soft rolling hills in warm
brand yellows with faint contour lines, a small NNACT workshop (solar roof,
AC unit, yellow awning) and a power line on the left, homes with AC units on
the right, and a yellow NNACT service van on a road winding between them.
Original artwork, drawn flat so it stays calm behind the sign-in card.
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / "apps/web/public/brand/signin/landscape.svg"
W, H = 1920, 760

SKY = "#FBF6EA"
HILL_BACK = "#FFF0C7"
HILL_MID = "#FFE3A1"
HILL_FRONT = "#FFD36B"
HILL_DEEP = "#FBC24A"
STRIPE = "#FFF6DD"
LINE = "#EFE3C4"
YELLOW = "#FFD400"
ORANGE = "#F7941D"
ORANGE_SOFT = "#F9B44C"
TRUNK = "#C98A3A"
WALL = "#FFFDF7"
ROOF = "#F3A93A"
INK = "#3A3A3A"
GLASS = "#FFF4CF"
PANEL = "#4B5565"
POLE = "#9A7344"


def contour_lines() -> str:
    """Faint topographic lines in the upper background, like a survey map."""
    lines = []
    for i in range(7):
        y = 90 + i * 46
        amp = 18 + i * 3
        lines.append(
            f'<path d="M-40 {y} C 260 {y - amp}, 520 {y + amp}, 820 {y} S 1380 {y - amp}, 1960 {y + amp * 0.4}" '
            f'fill="none" stroke="{LINE}" stroke-width="1.4" opacity="{0.9 - i * 0.08:.2f}"/>'
        )
    return "".join(lines)


def tree(x: float, ground: float, height: float, radius: float, color: str) -> str:
    """A lollipop tree: a slim trunk and a round canopy with a soft highlight."""
    top = ground - height
    return (
        f'<path d="M{x} {ground} L{x} {top + radius * 0.6}" stroke="{TRUNK}" stroke-width="5" stroke-linecap="round"/>'
        f'<path d="M{x} {top + radius * 1.4} L{x + radius * 0.5} {top + radius * 0.9}" stroke="{TRUNK}" stroke-width="3.5" stroke-linecap="round"/>'
        f'<circle cx="{x}" cy="{top}" r="{radius}" fill="{color}"/>'
        f'<circle cx="{x - radius * 0.35}" cy="{top - radius * 0.35}" r="{radius * 0.32}" fill="#FFFFFF" opacity="0.35"/>'
    )


def ac_unit(x: float, y: float, s: float = 1) -> str:
    """An outdoor AC condenser: the trade NNACT technicians service every day."""
    w, h = 34 * s, 24 * s
    return (
        f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{3 * s}" fill="#F1ECE0" stroke="{INK}" stroke-width="{1.6 * s}"/>'
        f'<circle cx="{x + w * 0.62}" cy="{y + h / 2}" r="{7 * s}" fill="none" stroke="{INK}" stroke-width="{1.4 * s}"/>'
        f'<path d="M{x + w * 0.62 - 5 * s} {y + h / 2} h{10 * s} M{x + w * 0.62} {y + h / 2 - 5 * s} v{10 * s}" stroke="{INK}" stroke-width="{1.2 * s}"/>'
        + "".join(f'<path d="M{x + 4 * s} {y + (6 + 5 * k) * s} h{8 * s}" stroke="{INK}" stroke-width="{1.2 * s}"/>' for k in range(3))
    )


def workshop(x: float, ground: float) -> str:
    """NNACT workshop: white walls, solar panels on the roof, a striped awning, an AC unit."""
    w, h = 170, 96
    top = ground - h
    roof = f'<path d="M{x - 14} {top + 2} L{x + 22} {top - 40} L{x + w - 22} {top - 40} L{x + w + 14} {top + 2} Z" fill="{ROOF}"/>'
    panels = "".join(
        f'<path d="M{x + 30 + i * 38} {top - 8} L{x + 44 + i * 38} {top - 34} L{x + 76 + i * 38} {top - 34} L{x + 62 + i * 38} {top - 8} Z" fill="{PANEL}"/>'
        f'<path d="M{x + 37 + i * 38} {top - 21} L{x + 69 + i * 38} {top - 21} M{x + 53 + i * 38} {top - 8} L{x + 60 + i * 38} {top - 34}" stroke="#8B97A8" stroke-width="1.2"/>'
        for i in range(3)
    )
    stripes = "".join(
        f'<path d="M{x + 18 + i * 27} {top + 22} h27 v18 a13.5 9 0 0 1 -27 0 Z" fill="{YELLOW if i % 2 == 0 else GLASS}"/>' for i in range(5)
    )
    return (
        f'<rect x="{x}" y="{top}" width="{w}" height="{h}" rx="4" fill="{WALL}"/>'
        + roof
        + panels
        + f'<rect x="{x + 12}" y="{top + 16}" width="{w - 24}" height="8" rx="2" fill="{INK}"/>'
        + stripes
        + f'<rect x="{x + 66}" y="{top + 50}" width="38" height="46" rx="3" fill="{INK}"/>'
        + f'<circle cx="{x + 97}" cy="{top + 74}" r="2.5" fill="{YELLOW}"/>'
        + f'<rect x="{x + 20}" y="{top + 54}" width="32" height="26" rx="3" fill="{GLASS}" stroke="{INK}" stroke-width="2"/>'
        + f'<rect x="{x + 118}" y="{top + 54}" width="32" height="26" rx="3" fill="{GLASS}" stroke="{INK}" stroke-width="2"/>'
        + ac_unit(x + w + 6, top + 50)
        # a small sign with the brand gear
        + f'<rect x="{x + 52}" y="{top - 64}" width="66" height="22" rx="5" fill="{INK}"/>'
        + f'<circle cx="{x + 66}" cy="{top - 53}" r="6" fill="{YELLOW}"/><circle cx="{x + 66}" cy="{top - 53}" r="2.4" fill="{INK}"/>'
        + f'<rect x="{x + 78}" y="{top - 56}" width="32" height="6" rx="3" fill="{YELLOW}"/>'
        + f'<path d="M{x + 70} {top - 42} v4 M{x + 100} {top - 42} v4" stroke="{INK}" stroke-width="2"/>'
    )


def home(x: float, ground: float, w: float, h: float) -> str:
    """A small home with a pitched roof, a window, a door and an AC unit."""
    top = ground - h
    return (
        f'<rect x="{x}" y="{top}" width="{w}" height="{h}" rx="3" fill="{WALL}"/>'
        f'<path d="M{x - 8} {top + 2} L{x + w / 2} {top - h * 0.62} L{x + w + 8} {top + 2} Z" fill="{ROOF}"/>'
        f'<rect x="{x + w * 0.14}" y="{top + h * 0.28}" width="{w * 0.28}" height="{h * 0.3}" rx="2" fill="{GLASS}" stroke="{INK}" stroke-width="1.6"/>'
        f'<rect x="{x + w * 0.58}" y="{top + h * 0.42}" width="{w * 0.24}" height="{h * 0.58}" rx="2" fill="{INK}"/>'
        + ac_unit(x + w + 4, top + h * 0.32, 0.8)
    )


def power_line() -> str:
    """Utility poles stepping down the left hill, with sagging wires."""
    poles = [(560, 520, 150), (760, 646, 120)]
    out = ""
    for px, ground, height in poles:
        top = ground - height
        out += (
            f'<path d="M{px} {ground} L{px} {top}" stroke="{POLE}" stroke-width="6" stroke-linecap="round"/>'
            f'<path d="M{px - 26} {top + 10} L{px + 26} {top + 10}" stroke="{POLE}" stroke-width="5" stroke-linecap="round"/>'
            + "".join(f'<circle cx="{px + dx}" cy="{top + 6}" r="3.5" fill="{INK}"/>' for dx in (-22, 0, 22))
        )
    (ax, ag, ah), (bx, bg, bh) = poles
    for dx in (-22, 0, 22):
        y1, y2 = ag - ah + 6, bg - bh + 6
        out += f'<path d="M{ax + dx} {y1} Q {(ax + bx) / 2 + dx} {max(y1, y2) + 46} {bx + dx} {y2}" fill="none" stroke="{INK}" stroke-width="1.4" opacity="0.7"/>'
        # wires running up toward the workshop
        out += f'<path d="M{ax + dx} {y1} Q {ax - 80 + dx} {y1 + 30} 430 {440 + dx * 0.2}" fill="none" stroke="{INK}" stroke-width="1.4" opacity="0.55"/>'
    return out


def van(x: float, y: float) -> str:
    """The NNACT service van, heading out to a job."""
    return (
        f'<ellipse cx="{x + 64}" cy="{y + 58}" rx="70" ry="7" fill="{INK}" opacity="0.12"/>'
        f'<path d="M{x} {y + 46} L{x} {y + 10} a10 10 0 0 1 10 -10 L{x + 86} {y} L{x + 108} {y + 20} L{x + 126} {y + 26} a8 8 0 0 1 6 8 L{x + 132} {y + 46} Z" fill="{YELLOW}"/>'
        f'<path d="M{x + 88} {y + 6} L{x + 104} {y + 22} L{x + 88} {y + 22} Z" fill="{GLASS}" stroke="{INK}" stroke-width="2" stroke-linejoin="round"/>'
        f'<rect x="{x + 10}" y="{y + 26}" width="70" height="7" rx="3.5" fill="{ORANGE}"/>'
        f'<circle cx="{x + 24}" cy="{y + 14}" r="6" fill="{INK}"/><circle cx="{x + 24}" cy="{y + 14}" r="2.3" fill="{YELLOW}"/>'
        f'<rect x="{x + 36}" y="{y + 10}" width="38" height="7" rx="3.5" fill="{INK}"/>'
        f'<path d="M{x} {y + 46} L{x + 132} {y + 46}" stroke="{INK}" stroke-width="3" stroke-linecap="round"/>'
        + "".join(
            f'<circle cx="{x + cx}" cy="{y + 48}" r="12" fill="{INK}"/><circle cx="{x + cx}" cy="{y + 48}" r="4.5" fill="#D9D4C3"/>' for cx in (28, 106)
        )
        + f'<rect x="{x + 128}" y="{y + 32}" width="6" height="5" rx="2" fill="#FFF7C2"/>'
    )


def scene() -> str:
    parts = [
        f'<rect width="{W}" height="{H}" fill="{SKY}"/>',
        contour_lines(),
        # Far hills across the whole width.
        f'<path d="M0 520 C 300 430, 620 470, 900 520 S 1500 600, 1920 470 L1920 {H} L0 {H} Z" fill="{HILL_BACK}"/>',
        # Left hill, carrying the workshop.
        f'<path d="M0 470 C 140 420, 300 400, 430 430 C 580 470, 680 610, 820 {H} L0 {H} Z" fill="{HILL_MID}"/>',
        f'<path d="M30 560 C 160 520, 300 520, 430 560" fill="none" stroke="{STRIPE}" stroke-width="10" stroke-linecap="round" opacity="0.8"/>',
        f'<path d="M80 620 C 230 590, 380 600, 520 660" fill="none" stroke="{STRIPE}" stroke-width="8" stroke-linecap="round" opacity="0.7"/>',
        # Right hill, carrying the homes.
        f'<path d="M1180 {H} C 1320 610, 1480 520, 1660 500 C 1780 488, 1860 505, 1920 515 L1920 {H} Z" fill="{HILL_MID}"/>',
        f'<path d="M1420 640 C 1560 590, 1720 570, 1900 585" fill="none" stroke="{STRIPE}" stroke-width="10" stroke-linecap="round" opacity="0.8"/>',
        # The road from the homes down to the bottom edge, with a dashed centre line.
        f'<path d="M1690 505 C 1640 560, 1560 580, 1520 620 C 1470 670, 1440 710, 1420 {H + 10}" fill="none" stroke="#FFF7E2" stroke-width="30" stroke-linecap="round"/>',
        f'<path d="M1690 505 C 1640 560, 1560 580, 1520 620 C 1470 670, 1440 710, 1420 {H + 10}" fill="none" stroke="#F7C948" stroke-width="2.5" stroke-dasharray="12 14"/>',
        # Foreground swells.
        f'<path d="M0 610 C 200 570, 420 615, 580 {H} L0 {H} Z" fill="{HILL_FRONT}"/>',
        f'<path d="M1500 {H} C 1620 670, 1780 650, 1920 662 L1920 {H} Z" fill="{HILL_FRONT}"/>',
        f'<path d="M0 {H - 40} C 500 {H - 70}, 1300 {H - 50}, 1920 {H - 64} L1920 {H} L0 {H} Z" fill="{HILL_BACK}" opacity="0.9"/>',
        f'<path d="M0 690 C 150 670, 290 680, 400 {H} L0 {H} Z" fill="{HILL_DEEP}" opacity="0.55"/>',
        # Survey lines on the hills, as in a contour map.
        f'<path d="M40 500 C 180 460, 320 455, 470 492" fill="none" stroke="{LINE}" stroke-width="1.4"/>',
        f'<path d="M1300 640 C 1430 570, 1580 540, 1760 532" fill="none" stroke="{LINE}" stroke-width="1.4"/>',
        # Left landmark: the workshop, its power line and trees.
        workshop(250, 430),
        power_line(),
        tree(150, 470, 92, 30, ORANGE),
        tree(205, 478, 64, 20, ORANGE_SOFT),
        tree(498, 478, 84, 26, ORANGE_SOFT),
        tree(640, 600, 76, 24, ORANGE),
        # Right landmark: homes and trees.
        home(1600, 502, 74, 56),
        home(1740, 494, 62, 48),
        tree(1540, 530, 80, 26, ORANGE),
        tree(1860, 500, 70, 22, ORANGE_SOFT),
        tree(1330, 640, 60, 20, ORANGE_SOFT),
        # The NNACT service van on its way to a job.
        van(1452, 574),
        # Two small birds in the sky.
        f'<path d="M1210 170 q 9 -9 18 0 q 9 -9 18 0" fill="none" stroke="{INK}" stroke-width="2" stroke-linecap="round" opacity="0.5"/>',
        f'<path d="M1262 196 q 7 -7 14 0 q 7 -7 14 0" fill="none" stroke="{INK}" stroke-width="2" stroke-linecap="round" opacity="0.4"/>',
    ]
    body = "\n".join(parts)
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" preserveAspectRatio="xMidYMax slice" role="img" aria-hidden="true">\n'
        f"{body}\n</svg>\n"
    )


if __name__ == "__main__":
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(scene())
    print(f"wrote {OUT.relative_to(ROOT)} ({OUT.stat().st_size // 1024} KB)")
