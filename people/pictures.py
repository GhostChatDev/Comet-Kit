"""Turns the raw pictures of people/make.mjs into small JPG and PNG files for the page."""
from __future__ import annotations

import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "build" / "people"
OUT = ROOT / "site" / "assets" / "people"


def main() -> int:
    total = 0
    for src in sorted(RAW.glob("*.raw")):
        name, size, _ = src.name.rsplit(".", 2)
        w, h, n = (int(v) for v in size.split("x"))
        img = Image.frombytes("RGBA" if n == 4 else "RGB", (w, h), src.read_bytes())
        if n == 4 and not name.endswith("normal"):
            out = OUT / f"{name}.png"
            img.quantize(192, method=Image.Quantize.FASTOCTREE).save(out, optimize=True)
        else:
            img = img.convert("RGB")
            if name.endswith("orm"):
                img = img.resize((w // 2, h // 2), Image.Resampling.BOX)
            out = OUT / f"{name}.jpg"
            img.save(out, quality=88 if name.endswith("normal") else 86, subsampling=0 if name.endswith("normal") else 2, optimize=True)
        total += out.stat().st_size
        print(f"{out.name} {out.stat().st_size}")
    print(f"{total} bytes")
    return 0


if __name__ == "__main__":
    sys.exit(main())
