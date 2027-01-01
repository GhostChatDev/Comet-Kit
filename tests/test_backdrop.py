"""2D backgrounds (backdrop/): every scene draws, the layers repeat sideways, the same seed gives the same picture."""
import json
import sys
from pathlib import Path

import numpy as np
import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / "backdrop"), str(ROOT / "things")]

import make  # noqa: E402
import scenes  # noqa: E402


@pytest.mark.parametrize("scene", list(scenes.SCENES))
def test_a_scene_has_its_layers_from_far_to_near(scene):
    layers, whole = make.make(scene)
    assert [name for name, _, _ in layers] == ["sky", "far", "middle", "near"]
    assert [speed for _, speed, _ in layers] == sorted(speed for _, speed, _ in layers)
    assert whole.size == (1920, 1080) and all(p.size == (1920, 1080) for _, _, p in layers)


def test_the_land_layers_meet_themselves_at_the_edges():
    layers, _ = make.make("meadow")
    for name, _, picture in layers[1:]:
        a = np.asarray(picture, np.int16)[..., 3]
        assert (np.abs(a[:, 0] - a[:, -1]) > 128).mean() < 0.01, name


def test_the_same_seed_gives_the_same_picture_and_another_does_not():
    one, two, other = (np.asarray(make.make("forest", seed=s)[1]) for s in (4, 4, 5))
    assert np.array_equal(one, two) and not np.array_equal(one, other)


def test_the_saved_files_are_listed_in_the_json(tmp_path):
    assert make.main(["seaside", "--mood", "night", "--look", "pixel", "--out", str(tmp_path)]) == 0
    plan = json.loads((tmp_path / "seaside-pixel-night.json").read_text(encoding="utf8"))
    assert [(tmp_path / layer["file"]).is_file() for layer in plan["layers"]] == [True] * 5
