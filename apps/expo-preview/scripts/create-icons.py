"""Generate simple VocabJP app icons from vector-like Pillow shapes."""

from pathlib import Path
from PIL import Image, ImageDraw

ASSETS = Path(__file__).resolve().parent.parent / "assets"
APP_ROOT = ASSETS.parent
RED = "#D12B1C"
DARK = "#A81F13"
CREAM = "#FAF7F2"
SCALE = 3


def icon(size: int, transparent: bool = False, monochrome: bool = False) -> Image.Image:
    unit = size * SCALE
    canvas = Image.new("RGBA", (unit, unit), (0, 0, 0, 0) if transparent else RED)
    draw = ImageDraw.Draw(canvas)

    def box(points):
        return tuple(round(value * unit / 1024) for value in points)

    if not monochrome:
        draw.ellipse(box((171, 171, 853, 853)), fill=CREAM)
        beam = RED
        shadow = DARK
    else:
        beam = "#FFFFFF"
        shadow = "#FFFFFF"

    def polygon(points, fill):
        draw.polygon([(round(x * unit / 1024), round(y * unit / 1024)) for x, y in points], fill=fill)

    # A torii gate uses broad forms that stay legible at notification size.
    polygon([(339, 414), (685, 414), (715, 448), (309, 448)], shadow)
    polygon([(318, 384), (706, 384), (746, 429), (278, 429)], beam)
    polygon([(367, 460), (414, 460), (401, 697), (348, 697)], beam)
    polygon([(610, 460), (657, 460), (676, 697), (623, 697)], beam)
    draw.rounded_rectangle(box((351, 475, 673, 509)), radius=round(unit * 0.015), fill=beam)
    draw.rounded_rectangle(box((411, 541, 613, 564)), radius=round(unit * 0.01), fill=beam)
    return canvas.resize((size, size), Image.Resampling.LANCZOS)


def main():
    ASSETS.mkdir(exist_ok=True)
    app_icon = icon(1024)
    app_icon.save(ASSETS / "icon.png")
    # Expo Go may request the root icon URL when reopening a cached LAN project.
    app_icon.save(APP_ROOT / "icon.png")
    icon(1024, transparent=True).save(ASSETS / "android-icon-foreground.png")
    Image.new("RGBA", (1024, 1024), RED).save(ASSETS / "android-icon-background.png")
    icon(1024, transparent=True, monochrome=True).save(ASSETS / "android-icon-monochrome.png")
    icon(1024, transparent=True).save(ASSETS / "splash-icon.png")
    icon(64).save(ASSETS / "favicon.png")


if __name__ == "__main__":
    main()
