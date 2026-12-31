#!/usr/bin/env python3
"""Cuts the figures out of a picture: a character sheet with several views, or a photo of one thing.
  python3 cut_sheet.py SHEET.png OUT [--box X,Y,W,H] [--least 0.25] [--soft 1.0]
Writes OUT/view_1.png, view_2.png ... (see-through background, all with the same height), and OUT/views.png with their numbers: LOOK at it.
--box    only this part of the sheet (in pixels), when it shows other things too. Several times: one figure each, for sheets in rows
--least  a figure is at least this part of the tallest one; smaller things (an axe, a letter) are left out
--soft   above 1 keeps more at the edge, below 1 cuts nearer
Needs: pip install opencv-python-headless numpy pillow"""
import argparse, os, sys
try:
    import cv2, numpy as np
    from PIL import Image, ImageDraw
except ImportError as e: sys.exit(f"Missing: {e.name}. pip install opencv-python-headless numpy pillow")


def background(rgb):
    """What the empty picture would look like: a smooth surface through the border, then through everything that lies near that surface. Figures that touch the border are left out."""
    h, w = rgb.shape[:2]; lab = cv2.cvtColor(rgb, cv2.COLOR_RGB2LAB).astype(np.float32); step = max(1, min(h, w) // 160); y, x = np.mgrid[0:h:step, 0:w:step]; small = lab[::step, ::step].reshape(-1, 3); y, x = y.ravel() / h * 2 - 1, x.ravel() / w * 2 - 1
    form = lambda x, y: np.stack([x ** i * y ** j for i in range(5) for j in range(5 - i)], -1); f = form(x, y); use = abs(y) > 0.92                                                                # top and bottom first: figures often reach the sides
    for turn in range(8):
        how = np.linalg.lstsq(f[use], small[use], rcond=None)[0]; miss = np.sqrt(((f @ how - small) ** 2).sum(1)); limit = max(4.0, 2.5 * np.median(miss[use])); use = (miss < limit) & ((np.maximum(abs(x), abs(y)) > 0.92) | (turn > 2))
        if use.sum() < 60: break
    Y, X = np.mgrid[0:h, 0:w]; return lab, (form((X / w * 2 - 1).ravel(), (Y / h * 2 - 1).ravel()) @ how).reshape(h, w, 3).astype(np.float32)


def cut(rgb, soft=1.0):
    """The mask of everything that is not background: first by colour, then the edge by GrabCut."""
    lab, empty = background(rgb); far = np.sqrt((((lab - empty) * [0.6, 1.3, 1.3]) ** 2).sum(2)); h, w = far.shape
    noise = min(8.0, np.percentile(far[: max(4, h // 40)], 90)); sure, maybe = max(26, noise * 3) / soft, max(9, noise * 1.6) / soft
    edge = cv2.morphologyEx(cv2.Canny(cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY), 40, 110), cv2.MORPH_CLOSE, np.ones((3, 3)))
    fill = ((far > sure) | (edge > 0) & (far > maybe)).astype(np.uint8); fill = cv2.morphologyEx(fill, cv2.MORPH_CLOSE, np.ones((5, 5))); fill = cv2.morphologyEx(fill, cv2.MORPH_OPEN, np.ones((3, 3)))
    outside = fill.copy(); outside = cv2.copyMakeBorder(outside, 1, 1, 1, 1, cv2.BORDER_CONSTANT, value=0); cv2.floodFill(outside, None, (0, 0), 2); solid = (outside[1:-1, 1:-1] != 2).astype(np.uint8)
    holes = ((solid == 1) & (fill == 0) & (far < min(maybe, 7 / soft))).astype(np.uint8)                                    # between arm and body the background shows through
    n, lab_, stat, _ = cv2.connectedComponentsWithStats(holes); solid[np.isin(lab_, [i for i in range(1, n) if stat[i, 4] > h * w * 0.00012])] = 0
    low = int(h * 0.86); flat = cv2.morphologyEx(solid[low:], cv2.MORPH_OPEN, np.ones((max(3, h // 70), 1))); solid[low:] = flat          # a line drawn for the floor is no part of a figure
    trust = np.full((h, w), cv2.GC_BGD, np.uint8); ring = np.ones((5, 5)); trust[cv2.dilate(solid, ring) > 0] = cv2.GC_PR_BGD; trust[solid > 0] = cv2.GC_PR_FGD; trust[(cv2.erode(solid, ring) > 0) & (far > sure)] = cv2.GC_FGD
    if (trust == cv2.GC_FGD).sum() < 50: return solid
    cv2.setRNGSeed(7); cv2.grabCut(cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR), trust, None, np.zeros((1, 65)), np.zeros((1, 65)), 3, cv2.GC_INIT_WITH_MASK)
    mask = ((trust == cv2.GC_FGD) | (trust == cv2.GC_PR_FGD)).astype(np.uint8)
    paper = np.median(rgb[: max(4, h // 40)].reshape(-1, 3), 0)                        # a large patch exactly the colour of the paper is paper, even when something closes it in
    if paper.min() > 225:
        same = ((np.abs(rgb.astype(np.int16) - paper).max(2) <= 4) & (mask > 0)).astype(np.uint8); same = cv2.morphologyEx(same, cv2.MORPH_OPEN, np.ones((3, 3))); n, lab_, stat, _ = cv2.connectedComponentsWithStats(same, connectivity=4)
        mask[np.isin(lab_, [i for i in range(1, n) if stat[i, 4] > h * w * 0.004 / soft])] = 0
    low = int(h * 0.9); lab = cv2.cvtColor(rgb[low:], cv2.COLOR_RGB2LAB).astype(np.int16)
    pale = ((mask[low:] > 0) & (lab[:, :, 0] > 170) & (np.abs(lab[:, :, 1] - 128) < 14) & (np.abs(lab[:, :, 2] - 128) < 20)).astype(np.uint8); n, lab_, stat, _ = cv2.connectedComponentsWithStats(pale)
    for i in range(1, n):
        if stat[i, 2] > 2.2 * stat[i, 3]: mask[low:][lab_ == i] = 0                  # pale, at the very bottom and much wider than high: a shadow drawn on the floor
    return mask


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); a.add_argument("sheet"); a.add_argument("out"); a.add_argument("--box", action="append"); a.add_argument("--least", type=float, default=0.25); a.add_argument("--soft", type=float, default=1.0); a = a.parse_args()
    whole = np.array(Image.open(a.sheet).convert("RGB")); found = []; os.makedirs(a.out, exist_ok=True); every = cut(whole, a.soft)
    for box in a.box or [None]:
        x, y, w, h = map(int, box.split(",")) if box else (0, 0, whole.shape[1], whole.shape[0]); rgb, mask = whole[y:y + h, x:x + w], every[y:y + h, x:x + w]
        n, part, stat, _ = cv2.connectedComponentsWithStats(cv2.dilate(mask, np.ones((3, 3)))); big = max([stat[i, 4] for i in range(1, n)] or [0]); one = []
        for i in range(1, n):
            if stat[i, 3] < h * a.least * 0.5 or stat[i, 4] < big * 0.08: continue
            m = (part == i) & (mask > 0); ys, xs = np.nonzero(m); one.append((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1, m))
        if box and one: one = [max(one, key=lambda o: o[4].sum())]                                          # one figure in each box
        found += [(o, rgb) for o in sorted(one, key=lambda o: o[0]) if o[3] - o[1] >= a.least * max(p[3] - p[1] for p in one)]
    if not found: sys.exit("I find no figure. A calm background of one colour works best; else cut it out by hand and save it as PNG with a see-through background")
    tall = max(o[3] - o[1] for o, _ in found); tiles = []
    for i, ((x0, y0, x1, y1, m), rgb) in enumerate(found, 1):
        alpha = cv2.GaussianBlur((m[y0:y1, x0:x1] * 255).astype(np.uint8), (3, 3), 0); im = Image.fromarray(np.dstack([rgb[y0:y1, x0:x1], alpha])); k = tall / im.height
        if abs(k - 1) > 0.005: im = im.resize((max(1, round(im.width * k)), tall), Image.LANCZOS)
        im.save(os.path.join(a.out, f"view_{i}.png")); tiles.append(im)
    old = [f for f in os.listdir(a.out) if f.startswith("view_") and f[5:-4].isdigit() and int(f[5:-4]) > len(tiles)]; [os.remove(os.path.join(a.out, f)) for f in old]
    show = Image.new("RGB", (sum(t.width + 24 for t in tiles) + 24, tall + 60), (255, 0, 200)); d = ImageDraw.Draw(show); x = 24                      # pink: whatever is left of the background jumps to the eye
    for i, t in enumerate(tiles, 1): show.paste(t, (x, 40), t); d.text((x + t.width // 2, 12), str(i), fill="white", font_size=24); x += t.width + 24
    show.save(os.path.join(a.out, "views.png")); print(f"{len(tiles)} views, {tall} px tall. Now LOOK at {os.path.join(a.out, 'views.png')}: pink is what is cut away")


if __name__ == "__main__": main()
