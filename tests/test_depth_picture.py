"""tools/depth_picture.py: the numbers of an outside depth tool become a grey picture, near is bright."""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))
import depth_picture  # noqa: E402


def hill():
    y, x = np.mgrid[0:60, 0:80]
    return 5 - np.clip(1 - np.hypot(x - 40, y - 30) / 25, 0, 1)  # 4 away on top, 5 on the ground


def test_near_is_bright(tmp_path):
    np.savez(tmp_path / "r.npz", depth=hill()[None], conf=np.ones((1, 60, 80)))
    assert depth_picture.main([str(tmp_path / "r.npz"), str(tmp_path / "d.png")]) == 0
    got = np.asarray(Image.open(tmp_path / "d.png")).astype(int)
    assert got.shape == (60, 80) and got[30, 40] == 65535 and got[0, 0] == 0


def test_holes_wild_dots_and_the_other_way_round(tmp_path):
    depth = hill()
    depth[0, 0], depth[5, 5] = np.nan, 1e6
    picture = depth_picture.grey(depth)
    assert picture[0, 0] == 0 and picture[5, 5] == 0 and picture[30, 40] > 60000
    turned = depth_picture.grey(1 / hill(), near_is_big=True)
    assert turned[30, 40] == 65535 and turned[59, 0] == 0


def test_what_cannot_be_used_is_one_sentence(tmp_path, capsys):
    np.savez(tmp_path / "a.npz", other=hill())
    np.save(tmp_path / "b.npy", np.ones((40, 40)))
    np.save(tmp_path / "c.npy", np.array([{"a": 1}], dtype=object), allow_pickle=True)
    for name in ("a.npz", "b.npy", "c.npy", "gone.npz"):
        assert depth_picture.main([str(tmp_path / name), str(tmp_path / "x.png")]) == 1
        said = capsys.readouterr().out.strip()
        assert said.count("\n") == 0 and said.startswith("This file cannot be used")
    assert not (tmp_path / "x.png").exists()
