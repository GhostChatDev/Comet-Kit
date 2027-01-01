"""The little pictures of the home page, all from our own things: site/assets/home/*.webp.

    python3 tools/make_site.py && NODE_PATH=$(npm root -g) python3 tools/home_pictures.py
"""

from __future__ import annotations

import json
import subprocess
import tempfile
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "site" / "assets" / "home"
PEOPLE = ROOT / "pixel" / "people" / "sprites-new"
TILE = 144  # dots a side; shown at half that size


def cut_out(picture: Image.Image, near: int = 16, holes: bool = False, shade: bool = False) -> Image.Image:
    """Takes away the plain ground that reaches the edge of a picture; holes: also where it looks through; shade: its shadow too."""
    rgba = np.array(picture.convert("RGBA"))
    high, wide = rgba.shape[:2]
    dots, ground = rgba[..., :3].astype(float), rgba[0, 0, :3].astype(float)
    alike = np.abs(dots - ground).max(axis=2) <= near
    if shade:  # the colour of the ground, only darker
        much = (dots @ ground) / (ground @ ground)
        alike |= (np.abs(dots - much[..., None] * ground).max(axis=2) <= 12) & (much > 0.4) & (much < 1.05)
    gone = np.zeros((high, wide), bool)
    todo = deque((y, x) for y in range(high) for x in (0, wide - 1)) + deque((y, x) for x in range(wide) for y in (0, high - 1))
    while todo:
        y, x = todo.popleft()
        if 0 <= y < high and 0 <= x < wide and alike[y, x] and not gone[y, x]:
            gone[y, x] = True
            todo.extend(((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)))
    rgba[alike if holes else gone, 3] = 0
    return Image.fromarray(rgba)


def trimmed(picture: Image.Image) -> Image.Image:
    picture = picture.convert("RGBA")
    return picture.crop(picture.getchannel("A").point(lambda a: 255 if a > 20 else 0).getbbox())


def fit(picture: Image.Image, wide: int, high: int, sharp: bool = False) -> Image.Image:
    k = min(wide / picture.width, high / picture.height)
    return picture.resize((max(1, round(picture.width * k)), max(1, round(picture.height * k))), Image.Resampling.NEAREST if sharp else Image.Resampling.LANCZOS)


def tile(picture: Image.Image, pad: int = 8, sharp: bool = False) -> Image.Image:
    """In the middle of a square, standing on its lower edge."""
    small, out = fit(trimmed(picture), TILE - 2 * pad, TILE - 2 * pad, sharp), Image.new("RGBA", (TILE, TILE))
    out.alpha_composite(small, ((TILE - small.width) // 2, TILE - pad - small.height))
    return out


def walk(name: str, view: str = "right") -> Image.Image:
    """The walk of a pixel person as one row of pictures, as narrow as it goes, all on one line."""
    sheet, data = Image.open(PEOPLE / f"{name}.png").convert("RGBA"), json.loads((PEOPLE / f"{name}.json").read_text())
    (cell, high), row = data["cell"], next(r for r in data["rows"] if r["view"] == view and r["clip"] == "walk")
    frames = [sheet.crop((i * cell, row["y"], (i + 1) * cell, row["y"] + high)) for i in range(row["frames"])]
    boxes = [f.getbbox() for f in frames]
    x0, y0, x1, y1 = (pick(b[k] for b in boxes) for k, pick in enumerate((min, min, max, max)))
    strip = Image.new("RGBA", ((x1 - x0) * len(frames), y1 - y0))
    for i, f in enumerate(frames):
        strip.alpha_composite(f.crop((x0, y0, x1, y1)), (i * (x1 - x0), 0))
    print(f"{name}: {len(frames)} pictures of {x1 - x0} x {y1 - y0}, {row['fps']} a second")
    return strip


def notes() -> Image.Image:
    """Sounds have no picture: the wave of a small melody."""
    big = Image.new("RGBA", (TILE * 4, TILE * 4))
    pen = ImageDraw.Draw(big)
    for i, tall in enumerate((0.26, 0.52, 0.86, 0.44, 0.68, 1.0, 0.58, 0.34)):
        x, half = 48 + i * 64, tall * 200
        pen.rounded_rectangle((x, 300 - half, x + 34, 300 + half), 17, fill="#62d4c8" if i % 3 else "#d6c48f")
    return big.resize((TILE, TILE), Image.Resampling.LANCZOS)


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as folder:
        subprocess.run(["node", str(ROOT / "tools" / "home_shots.cjs"), folder], check=True)
        shot = {p.stem: Image.open(p).convert("RGBA") for p in Path(folder).glob("*.png")}
    block = lambda name: Image.open(ROOT / "models" / "blocks" / f"{name}.png")
    thing = lambda name, holes=False: cut_out(Image.open(ROOT / "site" / "things" / f"{name}.webp"), holes=holes)
    gif = lambda name: cut_out(Image.open(ROOT / "site" / "assets" / "gifs" / f"{name}.gif").convert("RGB"), 10, shade=True)
    farm = Image.open(ROOT / "docs" / "farm-day.png").convert("RGB")
    wizard = Image.open(PEOPLE / "wizard.png").convert("RGBA").crop((0, 0, 396, 203))
    made = {
        # The scene at the top.
        "scene-knight": fit(trimmed(block("knight")), 300, 236), "scene-wanderer": fit(trimmed(shot["wanderer"]), 400, 470),
        "scene-cottage": fit(trimmed(thing("cottage-toy")), 380, 380), "scene-wizard-walk": walk("wizard"),
        # One for each door.
        "make": tile(block("pirate")), "moves": tile(block("ninja")), "workshop": tile(block("robot")), "library": tile(shot["viking"]),
        "wanderer": tile(trimmed(shot["wanderer"]).crop((0, 0, trimmed(shot["wanderer"]).width, 420))), "painted": tile(cut_out(shot["painted"].crop(tuple(int(v * s) for v, s in zip((0.3, 0, 0.7, 0.9), shot["painted"].size * 2))), 20)),
        "sprites": tile(wizard, 4, True), "things": tile(thing("chair-toy", True)), "gallery": tile(gif("chest")), "recipe3d": tile(gif("windmill")),
        "photo3d": tile(shot["photo"]), "farm": fit(farm.crop((237, 0, 1015, 778)), TILE, TILE),
        "backgrounds": fit(Image.open(ROOT / "site" / "backgrounds" / "seaside-small.webp").crop((0, 0, 180, 180)), TILE, TILE),
        "pixel": pixel_ghost(),
        "sounds": notes(), "parts": tile(cut_out(shot["gear"], 12, shade=True)),
    }
    made["scene"] = scene()
    share(made).convert("RGB").save(OUT / "share.jpg", quality=86)
    for name, picture in made.items():
        picture.save(OUT / f"{name}.webp", quality=84, method=6, exact=False)
    print(f"{len(made)} pictures, {sum(p.stat().st_size for p in OUT.glob('*.webp')) // 1024} KB in {OUT.relative_to(ROOT)}")


def scene() -> Image.Image:
    """The ground of the first screen: our meadow under the sky of our mountains, which is empty where the words stand. It repeats sideways."""
    layer, out = (lambda name: Image.open(ROOT / "site" / "backgrounds" / f"{name}.webp").convert("RGBA")), Image.new("RGBA", (960, 540))
    sky = np.array(layer("mountains-sky")).astype(float)
    empty, x = np.median(sky, axis=1, keepdims=True), np.arange(960)
    keep = np.clip(np.minimum((x - 748) / 16, (959 - x) / 8), 0, 1)[None, :, None]  # only the clouds at the right: one sun too many when it repeats
    out.alpha_composite(Image.fromarray((empty * (1 - keep) + sky * keep).round().astype(np.uint8)))
    far = np.array(layer("meadow-veryfar"))
    far[:int(540 * 0.42), :, 3] = 0  # without the balloon
    for picture in (Image.fromarray(far), layer("meadow-far"), layer("meadow-middle"), layer("meadow-near")):
        out.alpha_composite(picture)
    print("top of the sky: #%02x%02x%02x" % out.getpixel((480, 1))[:3])
    return out


def share(made: dict[str, Image.Image]) -> Image.Image:
    """What a chat shows beside a link: 1200 x 630."""
    out = made["scene"].resize((1200, 675), Image.Resampling.LANCZOS).crop((0, 45, 1200, 675))
    first = made["scene-wizard-walk"].crop((0, 0, 103, 194))
    for picture, x, high in ((made["scene-cottage"], 60, 300), (made["scene-knight"], 430, 250), (made["scene-wanderer"], 760, 330), (first, 980, 270)):
        small = fit(picture, 999, high)
        out.alpha_composite(small, (x, 600 - small.height))
    return out


def pixel_ghost() -> Image.Image:
    """The ghost of the Pixel art page's own preview."""
    picture = cut_out(Image.open(ROOT / "site" / "assets" / "pixel-preview.png"), 4)
    return tile(picture.crop((60, 0, 160, 80)), 14, True)


if __name__ == "__main__":
    main()
