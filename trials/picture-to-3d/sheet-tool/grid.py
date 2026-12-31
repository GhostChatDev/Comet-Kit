#!/usr/bin/env python3
"""Shows views enlarged with a grid in their own pixels, so that you can read off where a part begins and ends.
  python3 grid.py OUT.png view_1.png [view_2.png ...] [--rows 0,360] [--step 20] [--scale 4] [--edges 10]
--edges 10  prints, every 10 rows, where the figure begins and ends in x (several pieces side by side: several pairs). Take these numbers, not your eye's."""
import argparse
from PIL import Image, ImageDraw


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); a.add_argument("out"); a.add_argument("views", nargs="+"); a.add_argument("--rows"); a.add_argument("--step", type=int, default=20); a.add_argument("--scale", type=int, default=4); a.add_argument("--edges", type=int); a = a.parse_args()
    s = a.scale; tiles = []
    for path in a.views:
        im = Image.open(path).convert("RGBA"); y0, y1 = map(int, a.rows.split(",")) if a.rows else (0, im.height); y1 = min(y1, im.height); crop = im.crop((0, y0, im.width, y1)); big = crop.resize((crop.width * s, crop.height * s), Image.BICUBIC)
        t = Image.new("RGB", (big.width + 44, big.height + 22), (205, 210, 220)); t.paste(big, (44, 22), big); d = ImageDraw.Draw(t, "RGBA")
        for x in range(0, crop.width + 1, a.step): d.line([(44 + x * s, 22), (44 + x * s, t.height)], fill=(0, 60, 200, 70)); d.text((44 + x * s - 8, 6), str(x), fill=(0, 30, 120))
        for y in range((y0 // a.step) * a.step, y1, a.step):
            if y >= y0: d.line([(44, 22 + (y - y0) * s), (t.width, 22 + (y - y0) * s)], fill=(0, 60, 200, 70)); d.text((6, 22 + (y - y0) * s - 6), str(y), fill=(0, 30, 120))
        tiles.append(t)
    if a.edges:
        for path in a.views:
            al = Image.open(path).convert("RGBA").getchannel("A"); w, h = al.size; px = al.load(); print(f"{path}: y: x from-to")
            for y in range(a.edges // 2, h, a.edges):
                runs, x = [], 0
                while x < w:
                    if px[x, y] > 127:
                        x0 = x
                        while x < w and px[x, y] > 127: x += 1
                        if x - x0 > 1: runs.append(f"{x0}-{x - 1}")
                    x += 1
                if runs: print(f"  {y}: " + "  ".join(runs))
    sheet = Image.new("RGB", (sum(t.width for t in tiles) + 16 * len(tiles), max(t.height for t in tiles)), (90, 95, 105)); x = 0
    for t in tiles: sheet.paste(t, (x, 0)); x += t.width + 16
    sheet.save(a.out); print(f"{a.out}: {', '.join(f'{p}: {Image.open(p).size[0]} x {Image.open(p).size[1]}' for p in a.views)}")


if __name__ == "__main__": main()
