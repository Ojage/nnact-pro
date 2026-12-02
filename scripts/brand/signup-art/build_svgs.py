#!/usr/bin/env python3
"""Draws the company sign-up illustrations as SVG, one scene per step.

    python3 scripts/brand/signup-art/build_svgs.py

Writes account/company/branch/review/done .svg files next to this script.
render.mjs turns them into WebP for apps/web/public/brand/signup/.

Original NNACT Pro artwork: flat vector shapes in the brand palette taken
from the NNACT Pro logo (yellow-to-orange cloud, wrench, gear, appliance).
The "done" scene embeds the real logo from apps/web/public/brand.
"""
import base64
import math
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
W, H = 820, 1025  # 4:5, rendered at 2x

Y = "#FFD400"       # brand yellow
Y_SOFT = "#FFE766"
Y_PALE = "#FFF4B8"
O = "#F7941D"       # logo orange
O_DEEP = "#EE6B1F"
D = "#1E1E1E"       # near-black
INK = "#3A3A3A"
G = "#E7E4DC"       # warm light grey
G2 = "#F3F1EC"
CREAM = "#FFFBEA"
WHITE = "#FFFFFF"
GREEN = "#6FAE5B"


def svg(body: str) -> str:
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">
<defs>
  <linearGradient id="brand" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="{Y}"/><stop offset="1" stop-color="{O_DEEP}"/>
  </linearGradient>
  <linearGradient id="brandSoft" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="{Y_PALE}"/><stop offset="1" stop-color="#FFE2B8"/>
  </linearGradient>
</defs>
<rect width="{W}" height="{H}" fill="{CREAM}"/>
{body}
</svg>
"""


def cloud(cx: float, cy: float, s: float, fill: str, opacity: float = 1) -> str:
    """The logo's cloud silhouette, built from overlapping circles."""
    parts = [
        (cx - 150 * s, cy + 30 * s, 110 * s),
        (cx - 20 * s, cy - 60 * s, 160 * s),
        (cx + 150 * s, cy + 10 * s, 130 * s),
    ]
    circles = "".join(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r:.1f}"/>' for x, y, r in parts)
    base = f'<rect x="{cx - 260 * s:.1f}" y="{cy + 30 * s:.1f}" width="{520 * s:.1f}" height="{110 * s:.1f}" rx="{55 * s:.1f}"/>'
    return f'<g fill="{fill}" opacity="{opacity}">{circles}{base}</g>'


def tile(x: float, y: float, size: float, icon: str, rotate: float = 0) -> str:
    """A white rounded tile with a soft ground shadow, holding an icon drawn in a 0..100 box."""
    s = size / 100
    return (
        f'<g transform="translate({x},{y}) rotate({rotate} {size / 2} {size / 2})">'
        f'<rect x="4" y="10" width="{size}" height="{size}" rx="{size * 0.26}" fill="{D}" opacity="0.06"/>'
        f'<rect width="{size}" height="{size}" rx="{size * 0.26}" fill="{WHITE}"/>'
        f'<g transform="scale({s})">{icon}</g></g>'
    )


def shadow(cx: float, cy: float, rx: float, ry: float, opacity: float = 0.08) -> str:
    return f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="{D}" opacity="{opacity}"/>'


def check(cx: float, cy: float, r: float, fill: str = Y, stroke: str = D) -> str:
    k = r / 30
    return (
        f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{fill}"/>'
        f'<path d="M{cx - 12 * k},{cy + 1 * k} L{cx - 3 * k},{cy + 10 * k} L{cx + 14 * k},{cy - 9 * k}" '
        f'fill="none" stroke="{stroke}" stroke-width="{6 * k}" stroke-linecap="round" stroke-linejoin="round"/>'
    )


def bar(x: float, y: float, w: float, h: float = 14, fill: str = G) -> str:
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{h / 2}" fill="{fill}"/>'


# --- Icons, drawn in a 100x100 box ------------------------------------------------

WRENCH = (
    f'<g transform="rotate(-45 50 50)">'
    f'<rect x="44" y="30" width="12" height="52" rx="6" fill="{INK}"/>'
    f'<path d="M50 10 a20 20 0 1 1 -0.1 0 Z" fill="{O}"/>'
    f'<rect x="44" y="8" width="12" height="20" rx="3" fill="{WHITE}"/></g>'
)
SNOWFLAKE = "".join(
    f'<g transform="rotate({a} 50 50)"><rect x="47" y="18" width="6" height="64" rx="3" fill="#2F8FD8"/>'
    f'<path d="M40 28 L50 36 L60 28" fill="none" stroke="#2F8FD8" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>'
    f'<path d="M40 72 L50 64 L60 72" fill="none" stroke="#2F8FD8" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></g>'
    for a in (0, 60, 120)
)
BOLT = f'<path d="M56 14 L28 56 H48 L42 86 L72 42 H52 Z" fill="{Y}" stroke="{D}" stroke-width="4" stroke-linejoin="round"/>'
SUN = (
    f'<circle cx="50" cy="50" r="17" fill="{Y}"/>'
    + "".join(
        f'<rect x="47" y="12" width="6" height="14" rx="3" fill="{O}" transform="rotate({a} 50 50)"/>' for a in range(0, 360, 45)
    )
)
SHIELD = (
    f'<path d="M50 14 L80 26 V50 C80 70 66 82 50 88 C34 82 20 70 20 50 V26 Z" fill="{Y}"/>'
    f'<path d="M37 51 L46 60 L64 41" fill="none" stroke="{D}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>'
)
KEY = (
    f'<circle cx="34" cy="50" r="17" fill="none" stroke="{O}" stroke-width="9"/>'
    f'<rect x="48" y="45" width="36" height="10" rx="5" fill="{O}"/>'
    f'<rect x="66" y="50" width="9" height="16" rx="3" fill="{O}"/><rect x="76" y="50" width="8" height="12" rx="3" fill="{O}"/>'
)
CHAT = (
    f'<path d="M20 28 h60 a10 10 0 0 1 10 10 v26 a10 10 0 0 1 -10 10 h-34 l-14 12 v-12 h-12 a10 10 0 0 1 -10 -10 v-26 a10 10 0 0 1 10 -10 Z" fill="{Y}"/>'
    + "".join(f'<circle cx="{x}" cy="51" r="5" fill="{D}"/>' for x in (37, 50, 63))
)
TEAM = (
    f'<circle cx="36" cy="38" r="12" fill="{INK}"/><path d="M14 78 a22 22 0 0 1 44 0 Z" fill="{INK}"/>'
    f'<circle cx="66" cy="34" r="13" fill="{Y}"/><path d="M42 78 a24 24 0 0 1 48 0 Z" fill="{Y}"/>'
)
CLOCK = (
    f'<circle cx="50" cy="50" r="32" fill="none" stroke="{INK}" stroke-width="8"/>'
    f'<path d="M50 32 V50 L62 60" fill="none" stroke="{O}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>'
)
GEAR = (
    "".join(f'<rect x="43" y="12" width="14" height="20" rx="4" fill="{Y}" transform="rotate({a} 50 50)"/>' for a in range(0, 360, 45))
    + f'<circle cx="50" cy="50" r="26" fill="{Y}"/><circle cx="50" cy="50" r="11" fill="{WHITE}"/>'
)


def account() -> str:
    px, py, pw, ph = 250, 210, 320, 620
    otp = ""
    for i in range(4):
        x = px + 40 + i * 64
        active = i == 2
        otp += f'<rect x="{x}" y="{py + 380}" width="52" height="66" rx="14" fill="{WHITE}" stroke="{Y if active else G}" stroke-width="{4 if active else 3}"/>'
        if i < 2:
            otp += f'<circle cx="{x + 26}" cy="{py + 413}" r="8" fill="{D}"/>'
        if active:
            otp += f'<rect x="{x + 24}" y="{py + 397}" width="4" height="32" rx="2" fill="{D}"/>'
    body = (
        cloud(410, 470, 1.25, Y_PALE)
        + shadow(410, 860, 190, 22)
        + f'<rect x="{px}" y="{py}" width="{pw}" height="{ph}" rx="52" fill="{D}"/>'
        + f'<rect x="{px + 16}" y="{py + 16}" width="{pw - 32}" height="{ph - 32}" rx="38" fill="{WHITE}"/>'
        + f'<rect x="{px + 120}" y="{py + 30}" width="80" height="12" rx="6" fill="{D}"/>'
        # profile
        + f'<circle cx="410" cy="{py + 150}" r="66" fill="url(#brand)"/>'
        + f'<circle cx="410" cy="{py + 134}" r="24" fill="{WHITE}"/>'
        + f'<path d="M370 {py + 200} a40 36 0 0 1 80 0 Z" fill="{WHITE}"/>'
        + bar(330, py + 250, 160, 18, D)
        + bar(355, py + 284, 110, 12, G)
        + bar(px + 40, py + 336, 120, 10, G)
        + otp
        # continue button
        + f'<rect x="{px + 40}" y="{py + 500}" width="{pw - 80}" height="58" rx="29" fill="{Y}"/>'
        + f'<path d="M398 {py + 529} l10 10 l20 -20" fill="none" stroke="{D}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>'
        # floating tiles
        + tile(92, 400, 118, SHIELD, -8)
        + tile(612, 250, 108, KEY, 8)
        + tile(604, 640, 112, CHAT, -6)
        + f'<circle cx="160" cy="300" r="10" fill="{O}"/><circle cx="680" cy="560" r="7" fill="{Y}"/><circle cx="140" cy="720" r="6" fill="{D}" opacity="0.5"/>'
    )
    return svg(body)


def company() -> str:
    bx, by, bw, bh = 175, 420, 470, 400
    stripes = ""
    n = 9
    sw = bw / n
    for i in range(n):
        x = bx + i * sw
        color = Y if i % 2 == 0 else Y_PALE
        stripes += f'<rect x="{x:.1f}" y="{by + 20}" width="{sw:.1f}" height="52" fill="{color}"/>'
        stripes += f'<path d="M{x:.1f} {by + 72} a{sw / 2:.1f} {sw / 2.6:.1f} 0 0 0 {sw:.1f} 0 Z" fill="{color}"/>'
    window = lambda x: (
        f'<rect x="{x}" y="{by + 150}" width="120" height="120" rx="14" fill="{Y_PALE}" stroke="{D}" stroke-width="8"/>'
        f'<rect x="{x + 56}" y="{by + 150}" width="8" height="120" fill="{D}"/>'
        f'<rect x="{x}" y="{by + 206}" width="120" height="8" fill="{D}"/>'
        f'<path d="M{x + 16} {by + 196} l28 -28" stroke="{WHITE}" stroke-width="8" stroke-linecap="round"/>'
    )
    body = (
        cloud(410, 330, 1.2, Y_PALE)
        + shadow(410, 840, 280, 24)
        # sign on the roof
        + f'<rect x="270" y="{by - 112}" width="280" height="96" rx="20" fill="{D}"/>'
        + f'<g transform="translate(290 {by - 100}) scale(0.72)">{GEAR}</g>'
        + bar(375, by - 82, 150, 18, Y)
        + bar(375, by - 52, 100, 12, "#5A5A5A")
        + f'<rect x="300" y="{by - 18}" width="12" height="22" fill="{D}"/><rect x="508" y="{by - 18}" width="12" height="22" fill="{D}"/>'
        # building
        + f'<rect x="{bx}" y="{by}" width="{bw}" height="{bh}" rx="10" fill="{WHITE}"/>'
        + f'<rect x="{bx - 14}" y="{by}" width="{bw + 28}" height="26" rx="10" fill="{D}"/>'
        + stripes
        + window(bx + 40)
        + window(bx + bw - 160)
        + f'<rect x="{410 - 58}" y="{by + 150}" width="116" height="{bh - 150}" rx="12" fill="{D}"/>'
        + f'<rect x="{410 - 44}" y="{by + 166}" width="88" height="110" rx="8" fill="{INK}"/>'
        + f'<circle cx="{410 + 34}" cy="{by + 300}" r="7" fill="{Y}"/>'
        + f'<rect x="{bx - 20}" y="{by + bh - 6}" width="{bw + 40}" height="16" rx="8" fill="{G}"/>'
        # plants
        + f'<circle cx="{bx + 10}" cy="{by + bh - 30}" r="34" fill="{GREEN}"/><circle cx="{bx + 44}" cy="{by + bh - 14}" r="24" fill="#5E9A4C"/>'
        + f'<circle cx="{bx + bw - 10}" cy="{by + bh - 28}" r="30" fill="{GREEN}"/>'
        # the service trades
        + tile(70, 150, 104, SNOWFLAKE, -8)
        + tile(646, 170, 104, BOLT, 8)
        + tile(46, 560, 96, WRENCH, 6)
        + tile(678, 540, 96, SUN, -6)
        # company ID chip
        + f'<rect x="290" y="890" width="240" height="52" rx="26" fill="{WHITE}" stroke="{G}" stroke-width="3"/>'
        + f'<circle cx="322" cy="916" r="11" fill="{Y}"/>'
        + bar(344, 909, 160, 14, G)
    )
    return svg(body)


def branch() -> str:
    mx, my, mw, mh = 100, 200, 620, 640
    blocks = ""
    for (x, y, w, h) in [(140, 250, 150, 110), (330, 250, 170, 110), (540, 250, 140, 160), (140, 410, 150, 170),
                         (330, 410, 170, 80), (540, 460, 140, 120), (140, 630, 220, 160), (400, 540, 120, 250), (560, 630, 120, 160)]:
        blocks += f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="16" fill="{Y_PALE}"/>'
    pin = lambda cx, cy, s, fill: (
        f'<path transform="translate({cx} {cy}) scale({s})" d="M0 0 C-60 -70 -70 -110 -70 -140 a70 70 0 0 1 140 0 C70 -110 60 -70 0 0 Z" fill="{fill}"/>'
    )
    body = (
        cloud(410, 260, 1.1, Y_PALE, 0.8)
        + shadow(410, 880, 300, 22)
        + f'<rect x="{mx}" y="{my}" width="{mw}" height="{mh}" rx="44" fill="{WHITE}"/>'
        + f'<clipPath id="map"><rect x="{mx}" y="{my}" width="{mw}" height="{mh}" rx="44"/></clipPath>'
        + f'<g clip-path="url(#map)">{blocks}'
        + f'<path d="M{mx} 600 C 300 560, 420 620, {mx + mw} 520" stroke="#BFE3F7" stroke-width="34" fill="none"/>'
        + "</g>"
        + f'<path d="M260 700 C 300 600, 380 640, 470 520" fill="none" stroke="{D}" stroke-width="7" stroke-dasharray="4 16" stroke-linecap="round"/>'
        # second branch pin (smaller, orange)
        + shadow(258, 712, 26, 8, 0.15)
        + pin(258, 706, 0.42, O)
        + f'<circle cx="258" cy="647" r="14" fill="{WHITE}"/>'
        # main branch pin
        + shadow(480, 532, 52, 14, 0.18)
        + pin(480, 522, 0.95, "url(#brand)")
        + f'<circle cx="480" cy="389" r="50" fill="{WHITE}"/>'
        + f'<rect x="456" y="378" width="48" height="36" rx="4" fill="{D}"/>'
        + f'<path d="M448 380 L480 356 L512 380 Z" fill="{D}"/>'
        + f'<rect x="474" y="392" width="12" height="22" fill="{Y}"/>'
        # label pill
        + f'<rect x="520" y="430" width="200" height="56" rx="28" fill="{D}"/>'
        + f'<circle cx="548" cy="458" r="10" fill="{Y}"/>'
        + bar(568, 451, 128, 14, WHITE)
        # floating tiles
        + tile(54, 760, 104, TEAM, -6)
        + tile(660, 740, 100, CLOCK, 8)
        + tile(640, 128, 92, GEAR, -8)
    )
    return svg(body)


def review() -> str:
    cx, cy, cw, ch = 210, 210, 400, 600
    rows = ""
    icons = [
        f'<circle cx="0" cy="-6" r="10" fill="{INK}"/><path d="M-18 16 a18 16 0 0 1 36 0 Z" fill="{INK}"/>',
        f'<rect x="-16" y="-10" width="32" height="26" rx="3" fill="{INK}"/><path d="M-22 -8 L0 -24 L22 -8 Z" fill="{INK}"/>',
        f'<path d="M0 20 C-14 4 -16 -4 -16 -10 a16 16 0 0 1 32 0 C16 -4 14 4 0 20 Z" fill="{O}"/><circle cx="0" cy="-10" r="6" fill="{WHITE}"/>',
    ]
    for i, icon in enumerate(icons):
        y = cy + 190 + i * 120
        rows += f'<rect x="{cx + 34}" y="{y - 46}" width="{cw - 68}" height="96" rx="20" fill="{G2}"/>'
        rows += f'<g transform="translate({cx + 84} {y + 2})"><circle r="30" fill="{WHITE}"/>{icon}</g>'
        rows += bar(cx + 132, y - 16, 150, 16, D)
        rows += bar(cx + 132, y + 12, 100, 12, G)
        rows += check(cx + cw - 76, y + 2, 22)
    body = (
        cloud(410, 300, 1.15, Y_PALE)
        + shadow(410, 860, 230, 22)
        + f'<rect x="{cx}" y="{cy}" width="{cw}" height="{ch}" rx="40" fill="{D}"/>'
        + f'<rect x="{cx + 16}" y="{cy + 16}" width="{cw - 32}" height="{ch - 32}" rx="28" fill="{WHITE}"/>'
        + f'<rect x="{410 - 80}" y="{cy - 26}" width="160" height="64" rx="20" fill="{Y}"/>'
        + f'<circle cx="410" cy="{cy - 2}" r="12" fill="{D}"/>'
        + bar(cx + 40, cy + 80, 190, 22, D)
        + bar(cx + 40, cy + 114, 120, 12, G)
        + rows
        + f'<rect x="{cx + 40}" y="{cy + ch - 100}" width="{cw - 80}" height="56" rx="28" fill="{Y}"/>'
        + bar(cx + 130, cy + ch - 79, cw - 260, 14, D)
        # pen
        + f'<g transform="translate(640 560) rotate(35)"><rect x="-14" y="-120" width="28" height="200" rx="10" fill="{O}"/>'
        + f'<rect x="-14" y="-120" width="28" height="40" rx="10" fill="{D}"/><path d="M-14 80 L0 112 L14 80 Z" fill="{INK}"/></g>'
        + check(612, 820, 54)
        + f'<circle cx="150" cy="280" r="9" fill="{O}"/><circle cx="700" cy="300" r="7" fill="{Y}"/><circle cx="130" cy="760" r="6" fill="{D}" opacity="0.5"/>'
    )
    return svg(body)


def done() -> str:
    logo = base64.b64encode((ROOT / "apps/web/public/brand/nnact-pro-logo.webp").read_bytes()).decode()
    cx, cy = 410, 470
    rays = ""
    for i, a in enumerate(range(0, 360, 20)):
        color = Y if i % 2 == 0 else O
        rays += f'<rect x="{cx - 9}" y="{cy - 330}" width="18" height="90" rx="9" fill="{color}" opacity="0.55" transform="rotate({a} {cx} {cy})"/>'
    confetti = ""
    pieces = [(150, 210, Y, 20), (680, 230, O, -30), (110, 520, D, 15), (720, 470, Y, 40), (170, 800, O, -20),
              (650, 790, D, 25), (300, 140, O, 10), (540, 130, Y, -15), (90, 360, Y, 50), (740, 640, O, -40)]
    for x, y, color, rot in pieces:
        confetti += f'<rect x="{x}" y="{y}" width="26" height="12" rx="4" fill="{color}" transform="rotate({rot} {x + 13} {y + 6})"/>'
    body = (
        rays
        + confetti
        + shadow(cx, 760, 170, 20)
        + f'<circle cx="{cx}" cy="{cy}" r="215" fill="{WHITE}"/>'
        + f'<circle cx="{cx}" cy="{cy}" r="215" fill="none" stroke="{Y_PALE}" stroke-width="18"/>'
        + f'<image href="data:image/webp;base64,{logo}" x="{cx - 170}" y="{cy - 170}" width="340" height="340"/>'
        + check(cx + 150, cy + 160, 56, Y, D)
    )
    return svg(body)


if __name__ == "__main__":
    for name, fn in {"account": account, "company": company, "branch": branch, "review": review, "done": done}.items():
        (HERE / f"{name}.svg").write_text(fn())
        print("wrote", name)
