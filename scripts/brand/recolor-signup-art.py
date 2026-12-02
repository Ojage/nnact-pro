# Recolour the illustration's brand reds to NNACT yellow, keep skin, trees and
# greys, then cut one portrait scene per sign-up step and stamp the logo.
#
# Usage: python3 scripts/brand/recolor-signup-art.py SOURCE.png LOGO.webp OUTPUT_DIR
# Regenerates apps/web/public/brand/signup/signup-*.webp from the original
# "NNACT Pro Company Setup Illustration" (the owner's file, not in the repo).
import os
import sys
import numpy as np
from PIL import Image

source_path, logo_path, out_dir = sys.argv[1], sys.argv[2], sys.argv[3]
src = Image.open(source_path).convert("RGB")
rgb = np.asarray(src).astype(np.float32) / 255.0
r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
mx = rgb.max(-1); mn = rgb.min(-1); delta = mx - mn
hue = np.zeros_like(mx)
mask = delta > 1e-6
rm = mask & (mx == r); gm = mask & (mx == g) & ~rm; bm = mask & ~rm & ~gm
hue[rm] = ((g - b)[rm] / delta[rm]) % 6
hue[gm] = ((b - r)[gm] / delta[gm]) + 2
hue[bm] = ((r - g)[bm] / delta[bm]) + 4
hue *= 60.0
sat = np.where(mx > 0, delta / np.maximum(mx, 1e-6), 0)
val = mx
# Brand reds and maroons: hue near 0, clearly saturated. Skin (about 20-30 deg) is kept.
red = ((hue >= 338) | (hue <= 9)) & (sat > 0.32) & (val > 0.12)
# Soft pink backdrop blob: low saturation reds -> faint warm yellow.
pink = ((hue >= 330) | (hue <= 15)) & (sat > 0.02) & (sat <= 0.32) & (val > 0.85)
new_h = 49.0
new_s = np.where(red, np.clip(0.35 + sat * 0.65, 0, 1), np.where(pink, np.clip(sat * 1.4, 0, 0.25), sat))
new_v = np.where(red, np.clip(0.52 + val * 0.72, 0, 1), val)
h = np.where(red | pink, new_h, hue)
s = np.where(red | pink, new_s, sat)
v = new_v
# HSV -> RGB
c = v * s
x = c * (1 - np.abs((h / 60.0) % 2 - 1))
m = v - c
zeros = np.zeros_like(h)
sector = (h // 60).astype(int) % 6
out = np.zeros_like(rgb)
for k, (rr, gg, bb) in enumerate([(c, x, zeros), (x, c, zeros), (zeros, c, x), (zeros, x, c), (x, zeros, c), (c, zeros, x)]):
    sel = sector == k
    out[..., 0][sel] = rr[sel]; out[..., 1][sel] = gg[sel]; out[..., 2][sel] = bb[sel]
out += m[..., None]
changed = red | pink
result = np.where(changed[..., None], out, rgb)
img = Image.fromarray((np.clip(result, 0, 1) * 255).astype(np.uint8))

logo = Image.open(logo_path).convert("RGBA")

def scene(name, box, size, stamp=True):
    crop = img.crop(box).resize(size, Image.LANCZOS).convert("RGBA")
    if stamp:
        mark = logo.resize((88, 88), Image.LANCZOS)
        crop.alpha_composite(mark, (40, 36))
    crop.convert("RGB").save(os.path.join(out_dir, f"signup-{name}.webp"), "WEBP", quality=86, method=6)

portrait = (720, 900)
scene("account", (60, 124, 60 + 720, 124 + 900), portrait, stamp=False)
scene("company", (560, 60, 560 + 760, 60 + 950), portrait, stamp=False)
scene("branch", (900, 170, 900 + 600, 170 + 750), portrait, stamp=False)
scene("review", (360, 60, 360 + 760, 60 + 950), portrait, stamp=False)
scene("done", (190, 0, 190 + 819, 1024), portrait, stamp=True)
print("ok")
