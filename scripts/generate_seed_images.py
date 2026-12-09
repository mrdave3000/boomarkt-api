"""Generates placeholder JPEGs for the demo data set.

Usage: python3 scripts/generate_seed_images.py   (requires Pillow)

Writes public/uploads/seed/<id>.jpg for every establishment, product, coupon and
event, plus <clientId>-cover.jpg and <clientId>-avatar.jpg for every brand.
"""
import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "uploads" / "seed"
SIZE = (640, 480)

# Fonts with full Latin coverage (accents, em dash). Pillow's built-in font lacks them.
FONT_CANDIDATES = [
    "/System/Library/Fonts/Supplemental/Arial Bold.ttf",            # macOS
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",          # Debian/Ubuntu
    "C:/Windows/Fonts/arialbd.ttf",                                  # Windows
]


def font(size):
    for candidate in FONT_CANDIDATES:
        if Path(candidate).exists():
            return ImageFont.truetype(candidate, size)
    raise SystemExit("No suitable font found; add one to FONT_CANDIDATES")


def hex_to_rgb(value):
    value = value.lstrip("#")
    return tuple(int(value[i:i + 2], 16) for i in (0, 2, 4))


def shade(rgb, factor):
    return tuple(max(0, min(255, int(c * factor))) for c in rgb)


def gradient(size, color):
    top, bottom = shade(color, 1.25), shade(color, 0.6)
    img = Image.new("RGB", size)
    draw = ImageDraw.Draw(img)
    for y in range(size[1]):
        t = y / (size[1] - 1)
        draw.line([(0, y), (size[0], y)],
                  fill=tuple(int(a + (b - a) * t) for a, b in zip(top, bottom)))
    return img


def wrap(draw, text, font, width):
    lines, line = [], ""
    for word in text.split():
        candidate = f"{line} {word}".strip()
        if draw.textlength(candidate, font=font) <= width:
            line = candidate
        else:
            lines.append(line)
            line = word
    lines.append(line)
    return lines


def card(path, color, title, subtitle, size=SIZE):
    img = gradient(size, color)
    draw = ImageDraw.Draw(img)
    title_font = font(size[0] // 13)
    sub_font = font(size[0] // 26)
    margin = size[0] // 14
    y = size[1] - margin - size[0] // 26
    draw.text((margin, y), subtitle.upper(), font=sub_font, fill=(255, 255, 255, 200))
    for line in reversed(wrap(draw, title, title_font, size[0] - 2 * margin)):
        y -= int(size[0] / 13 * 1.2)
        draw.text((margin, y), line, font=title_font, fill="white")
    img.save(path, "JPEG", quality=72, optimize=True)


def avatar(path, color, brand):
    img = gradient((256, 256), color)
    draw = ImageDraw.Draw(img)
    initials = "".join(w[0] for w in brand.split() if w[0].isalpha())[:2].upper()
    initials_font = font(110)
    box = draw.textbbox((0, 0), initials, font=initials_font)
    draw.text(((256 - (box[2] - box[0])) / 2 - box[0], (256 - (box[3] - box[1])) / 2 - box[1]),
              initials, font=initials_font, fill="white")
    img.save(path, "JPEG", quality=80, optimize=True)


def main():
    data = json.loads((ROOT / "seed" / "data.json").read_text(encoding="utf-8"))
    OUT.mkdir(parents=True, exist_ok=True)
    clients = {c["_id"]: c for c in data["clients"]}
    color = lambda owner: hex_to_rgb(clients[owner]["color"])

    for c in data["clients"]:
        card(OUT / f"{c['_id']}-cover.jpg", hex_to_rgb(c["color"]), c["brand"], c["category"])
        avatar(OUT / f"{c['_id']}-avatar.jpg", hex_to_rgb(c["color"]), c["brand"])
    for kind, label in (("establishments", None), ("products", "product"),
                        ("cupons", "coupon"), ("events", "event")):
        for item in data[kind]:
            owner = clients[item["owner"]]
            card(OUT / f"{item['_id']}.jpg", color(item["owner"]), item["name"],
                 label or owner["category"])
    print(f"Wrote {len(list(OUT.glob('*.jpg')))} images to {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
