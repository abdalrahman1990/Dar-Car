#!/usr/bin/env python3
"""Generate Android legacy, round, and adaptive launcher icons from Dar & Car logo."""

from pathlib import Path
from PIL import Image, ImageDraw

SRC_LOGO = Path("src/assets/images/dar_car_logo_1798344047757.jpg")
RES_DIR = Path("android/app/src/main/res")
BG_HEX = "#0B4C61"

# Standard Android launcher sizes (legacy/round) and adaptive foreground sizes
DENSITIES = {
    "mipmap-mdpi": (48, 108),
    "mipmap-hdpi": (72, 162),
    "mipmap-xhdpi": (96, 216),
    "mipmap-xxhdpi": (144, 324),
    "mipmap-xxxhdpi": (192, 432),
}


def make_round(img: Image.Image) -> Image.Image:
    size = img.size[0]
    mask = Image.new("L", (size, size), 0)
    draw = ImageDraw.Draw(mask)
    draw.ellipse((0, 0, size - 1, size - 1), fill=255)
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    out.paste(img.convert("RGBA"), (0, 0), mask)
    return out


def make_adaptive_foreground(src: Image.Image, canvas_size: int) -> Image.Image:
    # Keep emblem inside Android adaptive safe zone (~68% of canvas)
    safe_size = int(round(canvas_size * 0.72))
    fg = Image.new("RGBA", (canvas_size, canvas_size), (0, 0, 0, 0))
    resized = src.convert("RGBA").resize((safe_size, safe_size), Image.Resampling.LANCZOS)
    offset = (canvas_size - safe_size) // 2
    fg.paste(resized, (offset, offset), resized)
    return fg


def main() -> None:
    if not SRC_LOGO.exists():
        raise FileNotFoundError(f"Logo not found: {SRC_LOGO}")

    base = Image.open(SRC_LOGO).convert("RGBA")
    # Center-crop to square if needed
    w, h = base.size
    side = min(w, h)
    left = (w - side) // 2
    top = (h - side) // 2
    square = base.crop((left, top, left + side, top + side))

    for folder, (legacy_px, fg_px) in DENSITIES.items():
        out_dir = RES_DIR / folder
        out_dir.mkdir(parents=True, exist_ok=True)

        legacy = square.resize((legacy_px, legacy_px), Image.Resampling.LANCZOS)
        legacy.save(out_dir / "ic_launcher.png", "PNG")
        make_round(legacy).save(out_dir / "ic_launcher_round.png", "PNG")
        make_adaptive_foreground(square, fg_px).save(out_dir / "ic_launcher_foreground.png", "PNG")

    values_dir = RES_DIR / "values"
    values_dir.mkdir(parents=True, exist_ok=True)
    bg_xml = values_dir / "ic_launcher_background.xml"
    bg_xml.write_text(
        f'<?xml version="1.0" encoding="utf-8"?>\n'
        f'<resources>\n'
        f'    <color name="ic_launcher_background">{BG_HEX}</color>\n'
        f'</resources>\n',
        encoding="utf-8",
    )

    anydpi_dir = RES_DIR / "mipmap-anydpi-v26"
    anydpi_dir.mkdir(parents=True, exist_ok=True)
    adaptive_xml = (
        '<?xml version="1.0" encoding="utf-8"?>\n'
        '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n'
        '    <background android:drawable="@color/ic_launcher_background"/>\n'
        '    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>\n'
        '</adaptive-icon>\n'
    )
    (anydpi_dir / "ic_launcher.xml").write_text(adaptive_xml, encoding="utf-8")
    (anydpi_dir / "ic_launcher_round.xml").write_text(adaptive_xml, encoding="utf-8")
    print("Generated Dar & Car Android launcher icons successfully.")


if __name__ == "__main__":
    main()
