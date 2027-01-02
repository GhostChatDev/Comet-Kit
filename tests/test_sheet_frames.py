"""Several sheets of one figure are made smaller by one factor: a crouch does not swell to the height of standing."""
import json

import numpy as np
from PIL import Image

import build


def _sheet(path, high):
    """A figure 40 dots wide with a red head of 30 dots; only the body below is lower when it crouches."""
    front = np.zeros((high, 40), int)
    front[30:] = 0x3060A0
    front[:30, 5:35] = 0xC04030
    top = np.full((40, 40), 0x3060A0)
    top[5:35, 5:35] = 0xC04030
    rgba = build.views_sheet({"top": top, "side": front.copy(), "front": front, "back": front.copy()})
    plain = np.zeros((*rgba.shape[:2], 3), np.uint8)
    plain[:] = (255, 0, 255)
    solid = rgba[..., 3] > 0
    plain[solid] = rgba[solid][:, :3]
    Image.fromarray(plain).save(path)
    return str(path)


def test_the_head_is_as_big_crouching_as_standing(tmp_path, monkeypatch):
    sheets = [_sheet(tmp_path / "stand.png", 100), _sheet(tmp_path / "crouch.png", 80)]
    out = tmp_path / "strip.png"
    args = ["--sheet", sheets[0], "--sheet", sheets[1], "--out", str(out), "--views", str(tmp_path / "views.png")]
    monkeypatch.setattr("sys.argv", ["build.py", *args])
    assert build.main() == 0
    meta = json.loads(out.with_suffix(".json").read_text())
    strip = np.asarray(Image.open(out).convert("RGBA")).astype(int)
    used, head = [], []
    for frame in range(2):
        row = strip[frame * meta["slice_h"] : (frame + 1) * meta["slice_h"]]
        red = (row[..., 0] > 150) & (row[..., 2] < 100) & (row[..., 3] > 0)
        slices = [slice(i * meta["slice_w"], (i + 1) * meta["slice_w"]) for i in range(meta["count"])]
        head.append((sum(red[:, s].any() for s in slices), max(red[:, s].any(0).sum() for s in slices)))
        used.append(sum((row[:, s, 3] > 0).any() for s in slices))
    assert head[0] == head[1], "the same head in both frames"
    assert abs(used[1] / used[0] - 0.8) < 0.03, "a crouch of 80 dots is 0.8 as high as standing 100"
