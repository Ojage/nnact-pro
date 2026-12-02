#!/usr/bin/env python3
"""Builds the animated (Lottie) versions of the sign-up illustrations.

    python3 scripts/brand/signup-art/build_lottie.py

Writes apps/web/public/brand/signup/signup-<scene>.json. Each animation has
two markers: "intro" (a slow story, played once) and "loop" (a calm cycle
whose first and last frames match, so it repeats seamlessly). The geometry
matches build_svgs.py, so the static WebP is the animation's resting frame.
"""
import base64
import json
from pathlib import Path

from lottie_kit import (
    BACK,
    EASE,
    EASE_OUT,
    LINEAR,
    Layer,
    Scene,
    arc_points,
    bob,
    circle,
    ellipse,
    fill,
    gradient,
    path,
    rect,
    stroke,
    _group,
)

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
OUT = ROOT / "apps/web/public/brand/signup"
W, H = 820, 1025
INTRO, END = 210, 360  # 7 s story, 5 s loop at 30 fps

Y, Y_PALE, O, O_DEEP = "#FFD400", "#FFF4B8", "#F7941D", "#EE6B1F"
D, INK, G, G2, CREAM, WHITE, GREEN, BLUE = "#1E1E1E", "#3A3A3A", "#E7E4DC", "#F3F1EC", "#FFFBEA", "#FFFFFF", "#6FAE5B", "#2F8FD8"


# --- Helpers ----------------------------------------------------------------------
def placed(items: list, cx: float, cy: float, scale: float = 100, rot: float = 0, anchor=(50, 50)) -> dict:
    g = _group(list(reversed(items)), "placed")  # back-to-front in, Lottie order out
    tr = g["it"][-1]
    tr["a"]["k"], tr["p"]["k"], tr["s"]["k"], tr["r"]["k"] = list(anchor), [cx, cy], [scale, scale], rot
    return g


def bar(x, y, w, h=14, color=G):
    return rect(x, y, w, h, h / 2, fill(color))


def shadow(cx, cy, rx, ry, opacity=8):
    return ellipse(cx, cy, rx, ry, fill(D, opacity))


def cloud_shapes(cx, cy, s, color=Y_PALE):
    return [
        circle(cx - 150 * s, cy + 30 * s, 110 * s, fill(color)),
        circle(cx - 20 * s, cy - 60 * s, 160 * s, fill(color)),
        circle(cx + 150 * s, cy + 10 * s, 130 * s, fill(color)),
        rect(cx - 260 * s, cy + 30 * s, 520 * s, 110 * s, 55 * s, fill(color)),
    ]


def check_shapes(cx, cy, r, bg=Y, fg=D, draw=None):
    k = r / 30
    return [
        circle(cx, cy, r, fill(bg)),
        path([(cx - 12 * k, cy + 1 * k), (cx - 3 * k, cy + 10 * k), (cx + 14 * k, cy - 9 * k)], stroke(fg, 6 * k), closed=False, trim_end=draw),
    ]


def tile_shapes(size_icon: list, x, y, size, rot=0):
    inner = [rect(4, 10, 100, 100, 26, fill(D, 6)), rect(0, 0, 100, 100, 26, fill(WHITE)), *size_icon]
    return [placed(inner, x + size / 2, y + size / 2, size, rot)]


def rotated(items, deg, pivot=(50, 50)):
    return placed(items, pivot[0], pivot[1], 100, deg, anchor=pivot)


# --- Icons in a 100x100 box -------------------------------------------------------------
def wrench():
    return [rotated([rect(44, 30, 12, 52, 6, fill(INK)), circle(50, 30, 20, fill(O)), rect(44, 8, 12, 20, 3, fill(WHITE))], -45)]


def snowflake():
    arm = lambda a: rotated(
        [
            rect(47, 18, 6, 64, 3, fill(BLUE)),
            path([(40, 28), (50, 36), (60, 28)], stroke(BLUE, 6), closed=False),
            path([(40, 72), (50, 64), (60, 72)], stroke(BLUE, 6), closed=False),
        ],
        a,
    )
    return [arm(0), arm(60), arm(120)]


def bolt():
    return [path([(56, 14), (28, 56), (48, 56), (42, 86), (72, 42), (52, 42)], [fill(Y), stroke(D, 4)])]


def sun():
    return [rotated([rect(47, 12, 6, 14, 3, fill(O))], a) for a in range(0, 360, 45)] + [circle(50, 50, 17, fill(Y))]


def shield():
    pts = [(50, 14), (80, 26), (80, 50), (50, 88), (20, 50), (20, 26)]
    tans = [((0, 0), (0, 0)), ((0, 0), (0, 0)), ((0, 0), (0, 20)), ((16, -6), (-16, -6)), ((0, 20), (0, 0)), ((0, 0), (0, 0))]
    return [path(pts, fill(Y), tangents=tans), path([(37, 51), (46, 60), (64, 41)], stroke(D, 7), closed=False)]


def key():
    return [
        circle(34, 50, 17, stroke(O, 9)),
        rect(48, 45, 36, 10, 5, fill(O)),
        rect(66, 50, 9, 16, 3, fill(O)),
        rect(76, 50, 8, 12, 3, fill(O)),
    ]


def chat():
    return [
        rect(10, 28, 80, 46, 10, fill(Y)),
        path([(32, 72), (48, 72), (32, 86)], fill(Y)),
        *[circle(x, 51, 5, fill(D)) for x in (37, 50, 63)],
    ]


def team():
    p1, t1 = arc_points(36, 78, 22, 22, 180, 360)
    p2, t2 = arc_points(66, 78, 24, 24, 180, 360)
    return [circle(36, 38, 12, fill(INK)), path(p1, fill(INK), tangents=t1), circle(66, 34, 13, fill(Y)), path(p2, fill(Y), tangents=t2)]


def clock():
    return [circle(50, 50, 32, stroke(INK, 8)), path([(50, 32), (50, 50), (62, 60)], stroke(O, 7), closed=False)]


def gear():
    return [rotated([rect(43, 12, 14, 20, 4, fill(Y))], a) for a in range(0, 360, 45)] + [
        circle(50, 50, 26, fill(Y)),
        circle(50, 50, 11, fill(WHITE)),
    ]


def background(scene: Scene, cloud_at, cloud_scale, cloud_opacity=100):
    scene.add(Layer("bg", [rect(0, 0, W, H, 0, fill(CREAM))], (W / 2, H / 2)))
    scene.add(
        Layer(
            "cloud",
            cloud_shapes(*cloud_at, cloud_scale),
            cloud_at,
            opacity=[(0, 0), (40, cloud_opacity)],
            scale=[(0, 92), (60, 100, EASE_OUT), (INTRO, 100), ((INTRO + END) / 2, 103), (END, 100)],
        )
    )


def pop(t, dur=24):
    """Scale keyframes: 0 -> overshoot -> 100, starting at frame t."""
    return [(0, 0), (t, 0, BACK), (t + dur, 100)]


def fade(t, dur=18):
    return [(0, 0), (t, 0), (t + dur, 100)]


def slide(t, dy, dur=30):
    return [(0, [0, dy]), (t, [0, dy], EASE_OUT), (t + dur, [0, 0])]


def tile_layer(scene, name, icon, x, y, size, rot, t, phase):
    c = (x + size / 2, y + size / 2)
    scene.add(
        Layer(
            name,
            tile_shapes(icon, x, y, size, rot),
            c,
            opacity=fade(t, 14),
            scale=pop(t),
            pos=[(0, [0, 0]), (INTRO, [0, 0])] + bob(INTRO, END, 9, phase)[1:],
        )
    )


# --- Scenes ---------------------------------------------------------------------------
def account() -> Scene:
    s = Scene("signup-account", W, H, INTRO, END)
    background(s, (410, 470), 1.25)
    px, py, pw, ph = 250, 210, 320, 620
    s.add(Layer("ground", [shadow(410, 860, 190, 22)], (410, 860), opacity=fade(10, 30)))
    phone = [
        rect(px, py, pw, ph, 52, fill(D)),
        rect(px + 16, py + 16, pw - 32, ph - 32, 38, fill(WHITE)),
        rect(px + 120, py + 30, 80, 12, 6, fill(D)),
    ]
    s.add(Layer("phone", phone, (410, py + ph), opacity=fade(0, 20), pos=slide(0, 60, 40)))
    avatar = [
        circle(410, py + 150, 66, gradient((344, py + 84), (476, py + 216), Y, O_DEEP)),
        circle(410, py + 134, 24, fill(WHITE)),
    ]
    sp, st = arc_points(410, py + 200, 40, 36, 180, 360)
    avatar.append(path(sp, fill(WHITE), tangents=st))
    s.add(Layer("avatar", avatar, (410, py + 150), scale=pop(34, 26)))
    for i, (x, y, w, h, c) in enumerate([(330, py + 250, 160, 18, D), (355, py + 284, 110, 12, G), (px + 40, py + 336, 120, 10, G)]):
        s.add(Layer(f"line{i}", [bar(x, y, w, h, c)], (x, y + h / 2), scale=[(0, [0, 100]), (52 + i * 8, [0, 100], EASE_OUT), (78 + i * 8, [100, 100])]))
    # The verification code fills in digit by digit; the highlight walks along.
    for i in range(4):
        x = px + 40 + i * 64
        y = py + 380
        typed = 96 + i * 18
        s.add(Layer(f"box{i}", [rect(x, y, 52, 66, 14, [fill(WHITE), stroke(G, 3)])], (x + 26, y + 33), opacity=fade(84 + i * 4, 12)))
        s.add(Layer(f"focus{i}", [rect(x, y, 52, 66, 14, stroke(Y, 4))], (x + 26, y + 33), opacity=[(0, 0), (typed - 14, 0), (typed - 8, 100), (typed, 100), (typed + 4, 0)]))
        s.add(Layer(f"digit{i}", [circle(x + 26, y + 33, 8, fill(D))], (x + 26, y + 33), scale=pop(typed, 12)))
    btn = [rect(px + 40, py + 500, pw - 80, 58, 29, fill(Y))]
    s.add(Layer("button", btn, (410, py + 529), opacity=fade(160, 14), scale=[(0, 90), (160, 90, BACK), (176, 100), (INTRO, 100), ((INTRO + END) / 2, 103), (END, 100)]))
    s.add(
        Layer(
            "button-check",
            [path([(398, py + 529), (408, py + 539), (428, py + 519)], stroke(D, 7), closed=False, trim_end=[(0, 0), (172, 0), (192, 100)])],
            (410, py + 529),
        )
    )
    tile_layer(s, "shield", shield(), 92, 400, 118, -8, 60, 0.0)
    tile_layer(s, "key", key(), 612, 250, 108, 8, 76, 0.6)
    tile_layer(s, "chat", chat(), 604, 640, 112, -6, 92, 0.3)
    for i, (x, y, r, c, op) in enumerate([(160, 300, 10, O, 100), (680, 560, 7, Y, 100), (140, 720, 6, D, 50)]):
        s.add(Layer(f"dot{i}", [circle(x, y, r, fill(c, op))], (x, y), scale=pop(110 + i * 10, 16), pos=[(0, [0, 0]), (INTRO, [0, 0])] + bob(INTRO, END, 6, i % 2)[1:]))
    return s


def company() -> Scene:
    s = Scene("signup-company", W, H, INTRO, END)
    background(s, (410, 330), 1.2)
    bx, by, bw, bh = 175, 420, 470, 400
    s.add(Layer("ground", [shadow(410, 840, 280, 24), rect(bx - 20, by + bh - 6, bw + 40, 16, 8, fill(G))], (410, 830), opacity=fade(0, 20)))
    building = [
        rect(bx, by, bw, bh, 10, fill(WHITE)),
        rect(bx - 14, by, bw + 28, 26, 10, fill(D)),
    ]
    s.add(Layer("building", building, (410, by + bh), opacity=fade(0, 16), scale=[(0, [100, 0]), (4, [100, 0], EASE_OUT), (44, [100, 100])]))
    n, sw = 9, bw / 9
    for i in range(n):
        x = bx + i * sw
        color = Y if i % 2 == 0 else Y_PALE
        sp, st = arc_points(x + sw / 2, by + 72, sw / 2, sw / 2.6, 0, 180)
        stripe = [rect(x, by + 20, sw + 0.5, 52, 0, fill(color)), path(sp, fill(color), tangents=st)]
        s.add(Layer(f"stripe{i}", stripe, (x + sw / 2, by + 20), scale=[(0, [100, 0]), (44 + i * 5, [100, 0], BACK), (64 + i * 5, [100, 100])]))
    sign = [
        rect(270, by - 112, 280, 96, 20, fill(D)),
        bar(375, by - 82, 150, 18, Y),
        bar(375, by - 52, 100, 12, "#5A5A5A"),
        rect(300, by - 18, 12, 22, 0, fill(D)),
        rect(508, by - 18, 12, 22, 0, fill(D)),
    ]
    s.add(Layer("sign", sign, (410, by - 18), opacity=fade(96, 14), pos=slide(96, -50, 26)))
    s.add(
        Layer(
            "sign-gear",
            [placed(gear(), 326, by - 64, 72)],
            (326, by - 64),
            opacity=fade(96, 14),
            pos=slide(96, -50, 26),
            rot=[(0, 0), (INTRO, 0), (END, 45, LINEAR)],
        )
    )

    def window(x, t):
        shapes = [
            rect(x, by + 150, 120, 120, 14, [fill(Y_PALE), stroke(D, 8)]),
            rect(x + 56, by + 150, 8, 120, 0, fill(D)),
            rect(x, by + 206, 120, 8, 0, fill(D)),
            path([(x + 16, by + 196), (x + 44, by + 168)], stroke(WHITE, 8), closed=False),
        ]
        s.add(Layer(f"window{x}", shapes, (x + 60, by + 210), scale=pop(t, 18)))

    window(bx + 40, 62)
    window(bx + bw - 160, 70)
    door = [rect(410 - 58, by + 150, 116, bh - 150, 12, fill(D)), rect(410 - 44, by + 166, 88, 110, 8, fill(INK)), circle(444, by + 300, 7, fill(Y))]
    s.add(Layer("door", door, (410, by + bh), scale=[(0, [100, 0]), (54, [100, 0], EASE_OUT), (78, [100, 100])]))
    plants = [circle(bx + 10, by + bh - 30, 34, fill(GREEN)), circle(bx + 44, by + bh - 14, 24, fill("#5E9A4C")), circle(bx + bw - 10, by + bh - 28, 30, fill(GREEN))]
    s.add(Layer("plants", plants, (410, by + bh), scale=pop(120, 18)))
    tile_layer(s, "snow", snowflake(), 70, 150, 104, -8, 128, 0.0)
    tile_layer(s, "bolt", bolt(), 646, 170, 104, 8, 140, 0.6)
    tile_layer(s, "wrench", wrench(), 46, 560, 96, 6, 152, 0.3)
    tile_layer(s, "sun", sun(), 678, 540, 96, -6, 164, 0.8)
    chip = [rect(290, 890, 240, 52, 26, [fill(WHITE), stroke(G, 3)]), circle(322, 916, 11, fill(Y)), bar(344, 909, 160, 14, G)]
    s.add(Layer("chip", chip, (410, 916), opacity=fade(176, 16), pos=slide(176, 30, 24)))
    return s


def pin_path(cx, cy, s):
    """The teardrop map pin, tip at (cx, cy)."""
    r = 70 * s
    top = cy - 140 * s
    pts = [(cx, cy), (cx - r, top), (cx, top - r), (cx + r, top)]
    tans = [
        ((60 * s, -70 * s), (-60 * s, -70 * s)),
        ((0, 30 * s), (0, -r * 0.552)),
        ((-r * 0.552, 0), (r * 0.552, 0)),
        ((0, -r * 0.552), (0, 30 * s)),
    ]
    return pts, tans


def branch() -> Scene:
    s = Scene("signup-branch", W, H, INTRO, END)
    background(s, (410, 260), 1.1, 80)
    mx, my, mw, mh = 100, 200, 620, 640
    s.add(Layer("ground", [shadow(410, 880, 300, 22)], (410, 880), opacity=fade(0, 20)))
    s.add(Layer("map", [rect(mx, my, mw, mh, 44, fill(WHITE))], (410, 520), opacity=fade(0, 18), scale=[(0, 94), (0, 94, EASE_OUT), (36, 100)]))
    blocks = [(140, 250, 150, 110), (330, 250, 170, 110), (540, 250, 140, 160), (140, 410, 150, 170), (330, 410, 170, 80), (540, 460, 140, 120), (140, 630, 220, 160), (400, 540, 120, 250), (560, 630, 120, 160)]
    for i, (x, y, w, h) in enumerate(blocks):
        s.add(Layer(f"block{i}", [rect(x, y, w, h, 16, fill(Y_PALE))], (x + w / 2, y + h / 2), opacity=fade(18 + i * 4, 12), scale=pop(18 + i * 4, 16)))
    river_pts = [(mx + 22, 600), (mx + mw - 22, 522)]
    river_t = [((0, 0), (200, -40)), ((-200, 40), (0, 0))]
    s.add(Layer("river", [path(river_pts, stroke("#BFE3F7", 34), closed=False, tangents=river_t, trim_end=[(0, 0), (46, 0), (86, 100)])], (410, 560)))
    route_t = [((0, 0), (40, -100)), ((-90, 120), (0, 0))]
    s.add(Layer("route", [path([(260, 700), (470, 520)], stroke(D, 7, (4, 16)), closed=False, tangents=route_t, trim_end=[(0, 0), (110, 0), (150, 100)])], (360, 610)))
    small_pts, small_t = pin_path(258, 706, 0.42)
    small = [shadow(258, 712, 26, 8, 15), path(small_pts, fill(O), tangents=small_t), circle(258, 647, 14, fill(WHITE))]
    s.add(Layer("pin-small", small, (258, 706), opacity=fade(90, 10), pos=[(0, [0, -120]), (90, [0, -120], BACK), (110, [0, 0])]))
    big_pts, big_t = pin_path(480, 522, 0.95)
    big = [
        path(big_pts, gradient((410, 322), (550, 522), Y, O_DEEP), tangents=big_t),
        circle(480, 389, 50, fill(WHITE)),
        rect(456, 378, 48, 36, 4, fill(D)),
        path([(448, 380), (480, 356), (512, 380)], fill(D)),
        rect(474, 392, 12, 22, 0, fill(Y)),
    ]
    s.add(Layer("pin-shadow", [shadow(480, 532, 52, 14, 18)], (480, 532), opacity=fade(146, 10), scale=[(0, 40), (146, 40), (166, 100), (INTRO, 100), ((INTRO + END) / 2, 82), (END, 100)]))
    s.add(
        Layer(
            "pin-main",
            big,
            (480, 522),
            opacity=fade(146, 8),
            pos=[(0, [0, -260]), (146, [0, -260], BACK), (170, [0, 0]), (INTRO, [0, 0]), ((INTRO + END) / 2, [0, -14]), (END, [0, 0])],
        )
    )
    label = [rect(520, 430, 200, 56, 28, fill(D)), circle(548, 458, 10, fill(Y)), bar(568, 451, 128, 14, WHITE)]
    s.add(Layer("label", label, (520, 458), opacity=fade(176, 14), scale=pop(176, 20)))
    tile_layer(s, "team", team(), 54, 760, 104, -6, 120, 0.0)
    tile_layer(s, "clock", clock(), 660, 740, 100, 8, 132, 0.6)
    tile_layer(s, "gear", gear(), 640, 128, 92, -8, 144, 0.3)
    return s


def review() -> Scene:
    s = Scene("signup-review", W, H, INTRO, END)
    background(s, (410, 300), 1.15)
    cx, cy, cw, ch = 210, 210, 400, 600
    s.add(Layer("ground", [shadow(410, 860, 230, 22)], (410, 860), opacity=fade(0, 20)))
    board = [
        rect(cx, cy, cw, ch, 40, fill(D)),
        rect(cx + 16, cy + 16, cw - 32, ch - 32, 28, fill(WHITE)),
        rect(410 - 80, cy - 26, 160, 64, 20, fill(Y)),
        circle(410, cy - 2, 12, fill(D)),
        bar(cx + 40, cy + 80, 190, 22, D),
        bar(cx + 40, cy + 114, 120, 12, G),
    ]
    s.add(Layer("board", board, (410, cy + ch), opacity=fade(0, 18), pos=slide(0, 70, 40)))
    sp, st = arc_points(0, 16, 18, 16, 180, 360)
    mini_pin = pin_path(0, 20, 0.23)
    icons = [
        [circle(0, -6, 10, fill(INK)), path([(x, y) for x, y in sp], fill(INK), tangents=st)],
        [rect(-16, -10, 32, 26, 3, fill(INK)), path([(-22, -8), (0, -24), (22, -8)], fill(INK))],
        [path(mini_pin[0], fill(O), tangents=mini_pin[1]), circle(0, -12, 6, fill(WHITE))],
    ]
    for i, icon in enumerate(icons):
        y = cy + 190 + i * 120
        row_in = 40 + i * 18
        row = [
            rect(cx + 34, y - 46, cw - 68, 96, 20, fill(G2)),
            placed([circle(0, 0, 30, fill(WHITE)), *icon], cx + 84, y + 2, 100, 0, anchor=(0, 0)),
            bar(cx + 132, y - 16, 150, 16, D),
            bar(cx + 132, y + 12, 100, 12, G),
        ]
        s.add(Layer(f"row{i}", row, (410, y), opacity=fade(row_in, 16), pos=[(0, [-40, 0]), (row_in, [-40, 0], EASE_OUT), (row_in + 26, [0, 0])]))
        ticked = 104 + i * 26
        s.add(Layer(f"tick{i}", check_shapes(cx + cw - 76, y + 2, 22, draw=[(0, 0), (ticked + 6, 0), (ticked + 20, 100)]), (cx + cw - 76, y + 2), scale=pop(ticked, 14)))
    btn = [rect(cx + 40, cy + ch - 100, cw - 80, 56, 28, fill(Y)), bar(cx + 130, cy + ch - 79, cw - 260, 14, D)]
    s.add(Layer("button", btn, (410, cy + ch - 72), opacity=fade(186, 12), scale=pop(186, 16)))
    pen = [
        placed(
            [rect(-14, -120, 28, 200, 10, fill(O)), rect(-14, -120, 28, 40, 10, fill(D)), path([(-14, 80), (0, 112), (14, 80)], fill(INK))],
            640,
            560,
            100,
            35,
            anchor=(0, 0),
        )
    ]
    s.add(
        Layer(
            "pen",
            pen,
            (640, 560),
            opacity=fade(90, 12),
            pos=[(0, [60, 40]), (90, [60, 40], EASE_OUT), (110, [-20, -120]), (130, [-20, -60]), (156, [-20, 0]), (184, [0, 0]), (INTRO, [0, 0]), ((INTRO + END) / 2, [0, -12]), (END, [0, 0])],
        )
    )
    s.add(Layer("big-check", check_shapes(612, 820, 54, draw=[(0, 0), (200, 0), (218, 100)]), (612, 820), scale=[(0, 0), (192, 0, BACK), (212, 100), (INTRO, 100), ((INTRO + END) / 2, 106), (END, 100)]))
    for i, (x, y, r, c, op) in enumerate([(150, 280, 9, O, 100), (700, 300, 7, Y, 100), (130, 760, 6, D, 50)]):
        s.add(Layer(f"dot{i}", [circle(x, y, r, fill(c, op))], (x, y), scale=pop(70 + i * 12, 16)))
    return s


def done() -> Scene:
    s = Scene("signup-done", W, H, INTRO, END)
    s.add(Layer("bg", [rect(0, 0, W, H, 0, fill(CREAM))], (W / 2, H / 2)))
    cx, cy = 410, 470
    rays = []
    for i, a in enumerate(range(0, 360, 20)):
        color = Y if i % 2 == 0 else O
        rays.append(rotated([rect(cx - 9, cy - 330, 18, 90, 9, fill(color, 55))], a, pivot=(cx, cy)))
    # 18 rays 20 degrees apart: turning by 20 degrees over the loop is seamless.
    s.add(Layer("rays", rays, (cx, cy), scale=[(0, 60), (30, 60, BACK), (80, 100)], opacity=fade(30, 30), rot=[(0, 0), (INTRO, 0), (END, 20, LINEAR)]))
    s.add(Layer("ground", [shadow(cx, 760, 170, 20)], (cx, 760), opacity=fade(20, 30)))
    s.add(Layer("disc", [circle(cx, cy, 215, fill(WHITE)), circle(cx, cy, 215, stroke(Y_PALE, 18))], (cx, cy), scale=[(0, 0), (6, 0, BACK), (40, 100)]))
    logo = base64.b64encode((ROOT / "apps/web/public/brand/nnact-pro-logo.webp").read_bytes()).decode()
    s.add_image("logo", f"data:image/webp;base64,{logo}", 512, (cx, cy), 340, scale=[(0, 0), (24, 0, BACK), (60, 100), (INTRO, 100), ((INTRO + END) / 2, 104), (END, 100)])
    s.add(Layer("badge", check_shapes(cx + 150, cy + 160, 56, draw=[(0, 0), (86, 0), (104, 100)]), (cx + 150, cy + 160), scale=pop(70, 20)))
    pieces = [(150, 210, Y, 20), (680, 230, O, -30), (110, 520, D, 15), (720, 470, Y, 40), (170, 800, O, -20), (650, 790, D, 25), (300, 140, O, 10), (540, 130, Y, -15), (90, 360, Y, 50), (740, 640, O, -40)]
    for i, (x, y, color, rot) in enumerate(pieces):
        start = 70 + (i * 11) % 60
        s.add(
            Layer(
                f"confetti{i}",
                [rect(x, y, 26, 12, 4, fill(color))],
                (x + 13, y + 6),
                opacity=fade(start, 10),
                pos=[(0, [0, -220]), (start, [0, -220], EASE_OUT), (start + 60, [0, 0])] + bob(INTRO, END, 10 + i % 3 * 4, i % 2)[0:],
                rot=[(0, rot - 160), (start, rot - 160, EASE_OUT), (start + 60, rot), (INTRO, rot), ((INTRO + END) / 2, rot + (12 if i % 2 else -12)), (END, rot)],
            )
        )
    return s


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for scene in (account(), company(), branch(), review(), done()):
        data = scene.to_json()
        target = OUT / f"{scene.name}.json"
        target.write_text(json.dumps(data, separators=(",", ":")))
        print(f"wrote {target.name}: {len(data['layers'])} layers, {target.stat().st_size // 1024} KB")
