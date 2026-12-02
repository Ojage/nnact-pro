"""Builds the desktop installer's art from the brand assets.

Outputs apps/desktop/build/:
  icon.png (512), icon.ico (16-256)     app and installer icons
  installerSidebar.bmp (164x314)        NSIS welcome/finish pages: the sign-in hills
  uninstallerSidebar.bmp                same art for the uninstaller
  installerHeader.bmp (150x57)          NSIS inner pages: hills strip

Run: python3 scripts/brand/desktop-art/build_installer_art.py
Needs ImageMagick (to rasterise the SVG) and Pillow.
"""
import subprocess
import tempfile
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / "apps/desktop/build"
LANDSCAPE = ROOT / "apps/web/public/brand/signin/landscape.svg"
LOGO = ROOT / "apps/web/public/brand/nnact-pro-logo.webp"
SKY = (251, 246, 234)
INK = (21, 21, 21)
MUTED = (95, 95, 95)
SCALE = 3  # draw large, then downsample for clean edges


def rasterise(height: int) -> Image.Image:
    with tempfile.TemporaryDirectory() as tmp:
        png = Path(tmp) / "landscape.png"
        subprocess.run(["magick", "-background", "none", "-density", "300", str(LANDSCAPE), "-resize", f"x{height}", str(png)], check=True)
        return Image.open(png).convert("RGBA")


def font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont:
    candidates = (
        ["/usr/share/fonts/rsms-inter-fonts/Inter-Bold.ttf", "/usr/share/fonts/liberation-sans-fonts/LiberationSans-Bold.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"]
        if bold
        else ["/usr/share/fonts/rsms-inter-fonts/Inter-Medium.ttf", "/usr/share/fonts/liberation-sans-fonts/LiberationSans-Regular.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"]
    )
    for path in candidates:
        if Path(path).exists():
            return ImageFont.truetype(path, size)
    raise SystemExit("no usable font found; install Inter, Liberation Sans or DejaVu Sans")


def sky(width: int, height: int) -> Image.Image:
    top, bottom = (253, 249, 239), SKY
    image = Image.new("RGBA", (width, height))
    draw = ImageDraw.Draw(image)
    for y in range(height):
        t = y / max(1, height - 1)
        draw.line([(0, y), (width, y)], fill=tuple(round(a + (b - a) * t) for a, b in zip(top, bottom)) + (255,))
    return image


def sidebar() -> Image.Image:
    w, h = 164 * SCALE, 314 * SCALE
    canvas = sky(w, h)
    # The hills fill the lower 60%, cropped around the workshop near the left third.
    hills = rasterise(int(h * 0.62))
    left = int(hills.width * 0.07)
    canvas.alpha_composite(hills.crop((left, 0, left + w, hills.height)), (0, h - hills.height))
    # The sun, as in the app's setup screen.
    draw = ImageDraw.Draw(canvas)
    draw.ellipse([w - 70 * SCALE // 2 - 22 * SCALE, 134 * SCALE, w - 22 * SCALE, 134 * SCALE + 70 * SCALE // 2], fill=(255, 243, 176, 255))
    logo = Image.open(LOGO).convert("RGBA").resize((44 * SCALE, 44 * SCALE), Image.LANCZOS)
    canvas.alpha_composite(logo, (14 * SCALE, 18 * SCALE))
    draw.text((14 * SCALE, 68 * SCALE), "NNACT Pro", font=font(17 * SCALE, bold=True), fill=INK)
    draw.text((14 * SCALE, 90 * SCALE), "Works offline.", font=font(9 * SCALE), fill=MUTED)
    draw.text((14 * SCALE, 102 * SCALE), "Syncs when you're back.", font=font(9 * SCALE), fill=MUTED)
    return canvas.resize((164, 314), Image.LANCZOS)


def header() -> Image.Image:
    w, h = 150 * SCALE, 57 * SCALE
    canvas = sky(w, h)
    hills = rasterise(h * 2)
    left = int(hills.width * 0.44)
    canvas.alpha_composite(hills.crop((left, hills.height - h, left + w, hills.height)), (0, 0))
    logo = Image.open(LOGO).convert("RGBA").resize((40 * SCALE, 40 * SCALE), Image.LANCZOS)
    canvas.alpha_composite(logo, (w - 46 * SCALE, 8 * SCALE))
    return canvas.resize((150, 57), Image.LANCZOS)


def bmp(image: Image.Image, path: Path) -> None:
    # NSIS wants 24-bit BMPs without alpha.
    flat = Image.new("RGB", image.size, SKY)
    flat.paste(image, mask=image.split()[3])
    flat.save(path, "BMP")


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    logo = Image.open(LOGO).convert("RGBA")
    logo.resize((512, 512), Image.LANCZOS).save(OUT / "icon.png")
    logo.save(OUT / "icon.ico", sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
    side = sidebar()
    bmp(side, OUT / "installerSidebar.bmp")
    bmp(side, OUT / "uninstallerSidebar.bmp")
    bmp(header(), OUT / "installerHeader.bmp")
    print("installer art written to", OUT.relative_to(ROOT))


if __name__ == "__main__":
    main()
