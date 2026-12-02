"""A small Lottie (bodymovin) writer for hand-built vector animations.

Shapes are drawn in absolute scene coordinates. Each `Layer` gets an anchor
(the point it scales and rotates around) and keyframed transforms expressed
as offsets from rest, so a layer at rest renders exactly where it was drawn.
"""
from __future__ import annotations

import math

FPS = 30


def hex_rgba(color: str, alpha: float = 1.0) -> list[float]:
    c = color.lstrip("#")
    return [int(c[i : i + 2], 16) / 255 for i in (0, 2, 4)] + [alpha]


# --- Easing ---------------------------------------------------------------------
EASE = ({"x": [0.42], "y": [0]}, {"x": [0.58], "y": [1]})
EASE_OUT = ({"x": [0.16], "y": [1]}, {"x": [0.3], "y": [1]})
BACK = ({"x": [0.34], "y": [0]}, {"x": [0.64], "y": [1.56]})  # overshoot on arrival
LINEAR = ({"x": [0], "y": [0]}, {"x": [1], "y": [1]})


def static(value):
    return {"a": 0, "k": value}


def animated(frames: list[tuple], easing=EASE):
    """frames: [(t, value) or (t, value, easing)]; value may be a scalar or list."""
    keys = []
    for idx, frame in enumerate(frames):
        t, value = frame[0], frame[1]
        ease = frame[2] if len(frame) > 2 else easing
        v = value if isinstance(value, list) else [value]
        key = {"t": t, "s": v}
        if idx < len(frames) - 1:
            key["o"], key["i"] = ease
        keys.append(key)
    return {"a": 1, "k": keys}


def prop(value_or_frames, easing=EASE):
    if isinstance(value_or_frames, list) and value_or_frames and isinstance(value_or_frames[0], tuple):
        return animated(value_or_frames, easing)
    return static(value_or_frames)


# --- Shape items ----------------------------------------------------------------
def _group(items: list, name: str = "g") -> dict:
    return {
        "ty": "gr",
        "nm": name,
        "it": items
        + [
            {
                "ty": "tr",
                "p": static([0, 0]),
                "a": static([0, 0]),
                "s": static([100, 100]),
                "r": static(0),
                "o": static(100),
                "sk": static(0),
                "sa": static(0),
            }
        ],
    }


def fill(color: str, opacity: float = 100) -> dict:
    return {"ty": "fl", "c": static(hex_rgba(color)), "o": prop(opacity), "r": 1}


def gradient(start: tuple, end: tuple, c0: str, c1: str) -> dict:
    a, b = hex_rgba(c0), hex_rgba(c1)
    return {
        "ty": "gf",
        "o": static(100),
        "r": 1,
        "t": 1,
        "s": static(list(start)),
        "e": static(list(end)),
        "g": {"p": 2, "k": static([0, a[0], a[1], a[2], 1, b[0], b[1], b[2]])},
    }


def stroke(color: str, width: float, dash: tuple | None = None) -> dict:
    item = {"ty": "st", "c": static(hex_rgba(color)), "o": static(100), "w": static(width), "lc": 2, "lj": 2, "ml": 4}
    if dash:
        item["d"] = [
            {"n": "d", "nm": "dash", "v": static(dash[0])},
            {"n": "g", "nm": "gap", "v": static(dash[1])},
            {"n": "o", "nm": "offset", "v": static(0)},
        ]
    return item


def trim(end_frames) -> dict:
    return {"ty": "tm", "s": static(0), "e": prop(end_frames), "o": static(0), "m": 1}


def rect(x, y, w, h, r, paint) -> dict:
    return _group([{"ty": "rc", "p": static([x + w / 2, y + h / 2]), "s": static([w, h]), "r": static(r), "d": 1}, *_paints(paint)], "rect")


def ellipse(cx, cy, rx, ry, paint) -> dict:
    return _group([{"ty": "el", "p": static([cx, cy]), "s": static([rx * 2, ry * 2]), "d": 1}, *_paints(paint)], "ellipse")


def circle(cx, cy, r, paint) -> dict:
    return ellipse(cx, cy, r, r, paint)


def path(points: list, paint, closed: bool = True, tangents: list | None = None, trim_end=None) -> dict:
    """points: [(x, y)]; tangents: [((inx, iny), (outx, outy))] relative to each point."""
    tans = tangents or [((0, 0), (0, 0))] * len(points)
    shape = {
        "ty": "sh",
        "ks": static({"c": closed, "v": [list(p) for p in points], "i": [list(t[0]) for t in tans], "o": [list(t[1]) for t in tans]}),
        "d": 1,
    }
    items = [shape]
    if trim_end is not None:
        items.append(trim(trim_end))
    return _group(items + _paints(paint), "path")


def _paints(paint) -> list:
    # Lottie draws earlier items on top; callers list paints SVG-style (fill, then stroke on top).
    return list(reversed(paint)) if isinstance(paint, list) else [paint]


def arc_points(cx, cy, rx, ry, start_deg, end_deg, steps=4):
    """Bezier points for an elliptical arc (degrees, 0 = +x, clockwise in screen space)."""
    pts, tans = [], []
    total = math.radians(end_deg - start_deg)
    seg = total / steps
    k = 4 / 3 * math.tan(seg / 4)
    for i in range(steps + 1):
        a = math.radians(start_deg) + seg * i
        x, y = cx + rx * math.cos(a), cy + ry * math.sin(a)
        dx, dy = -rx * math.sin(a) * k, ry * math.cos(a) * k
        pts.append((x, y))
        tans.append(((-dx, -dy), (dx, dy)))
    return pts, tans


# --- Layers ---------------------------------------------------------------------
class Layer:
    def __init__(self, name: str, shapes: list, anchor: tuple, *, opacity=100, pos=None, scale=None, rot=None):
        # Callers list shapes back to front (SVG order); Lottie draws the first on top.
        self.name, self.shapes, self.anchor = name, list(reversed(shapes)), anchor
        self.opacity, self.pos, self.scale, self.rot = opacity, pos, scale, rot

    def transform(self) -> dict:
        ax, ay = self.anchor
        if self.pos is None:
            position = static([ax, ay, 0])
        else:
            position = animated([(f[0], [ax + f[1][0], ay + f[1][1], 0], *f[2:]) for f in self.pos])
        if self.scale is None:
            scale = static([100, 100, 100])
        else:
            scale = animated([(f[0], (f[1] + [100]) if isinstance(f[1], list) else [f[1], f[1], 100], *f[2:]) for f in self.scale])
        return {
            "o": prop(self.opacity),
            "r": prop(self.rot if self.rot is not None else 0),
            "p": position,
            "a": static([ax, ay, 0]),
            "s": scale,
        }


class Scene:
    def __init__(self, name: str, width: int, height: int, intro: int, end: int):
        self.name, self.w, self.h, self.intro, self.end = name, width, height, intro, end
        self.layers: list[dict] = []
        self.assets: list[dict] = []

    def add(self, layer: Layer) -> None:
        self.layers.append(
            {
                "ddd": 0,
                "ind": len(self.layers) + 1,
                "ty": 4,
                "nm": layer.name,
                "sr": 1,
                "ks": layer.transform(),
                "ao": 0,
                "shapes": layer.shapes,
                "ip": 0,
                "op": self.end,
                "st": 0,
                "bm": 0,
            }
        )

    def add_image(self, name: str, data_uri: str, size: int, center: tuple, draw: float, *, opacity=100, scale=None) -> None:
        self.assets.append({"id": name, "w": size, "h": size, "u": "", "p": data_uri, "e": 1})
        base = draw / size * 100
        layer = Layer(name, [], (size / 2, size / 2), opacity=opacity)
        ks = layer.transform()
        ks["p"] = static([center[0], center[1], 0])
        ks["s"] = (
            animated([(f[0], [base * f[1] / 100, base * f[1] / 100, 100], *f[2:]) for f in scale]) if scale else static([base, base, 100])
        )
        self.layers.append(
            {"ddd": 0, "ind": len(self.layers) + 1, "ty": 2, "nm": name, "refId": name, "sr": 1, "ks": ks, "ao": 0, "ip": 0, "op": self.end, "st": 0, "bm": 0}
        )

    def to_json(self) -> dict:
        # Lottie draws the first layer on top; layers were added back to front.
        layers = list(reversed(self.layers))
        for i, layer in enumerate(layers, start=1):
            layer["ind"] = i
        return {
            "v": "5.7.4",
            "fr": FPS,
            "ip": 0,
            "op": self.end,
            "w": self.w,
            "h": self.h,
            "nm": self.name,
            "ddd": 0,
            "assets": self.assets,
            "layers": layers,
            "markers": [
                {"tm": 0, "cm": "intro", "dr": self.intro},
                {"tm": self.intro, "cm": "loop", "dr": self.end - self.intro},
            ],
        }


def bob(intro: int, end: int, amplitude: float, phase: float = 0.0, axis: str = "y") -> list[tuple]:
    """A seamless up-and-down loop between intro and end (offsets in px)."""
    mid = intro + (end - intro) / 2
    a = amplitude * (1 if phase < 0.5 else -1)
    off = (lambda v: [0, v]) if axis == "y" else (lambda v: [v, 0])
    return [(intro, off(0)), (mid, off(-a)), (end, off(0))]
