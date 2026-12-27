"""The light strip, and that Godot and the web page light it with the same numbers."""

from __future__ import annotations

import io
import re
from pathlib import Path

import numpy as np
from PIL import Image

import recipe as R
from light import light_strip, open_sides
from test_recipe import one, shed

ROOT = Path(__file__).resolve().parent.parent


def read(name: str) -> str:
    return (ROOT / name).read_text(encoding="utf-8")


def numbers(text: str) -> list[float]:
    return [float(n) for n in re.findall(r"-?\d+(?:\.\d+)?", text)]


def test_open_sides_point_out_of_a_box():
    occ = np.zeros((3, 12, 12), dtype=bool)
    occ[:, 2:10, 2:10] = True
    sides = open_sides(occ)
    assert np.allclose(sides[1, 5, 9], (1, 0)) and np.allclose(sides[1, 5, 2], (-1, 0))
    assert np.allclose(sides[1, 9, 5], (0, 1)) and np.allclose(sides[1, 2, 5], (0, -1))
    assert (sides[1, 4:8, 4:8] == 0).all() and (sides[~occ] == 0).all()
    corner = sides[1, 9, 9]
    assert np.isclose(np.linalg.norm(corner), 1) and np.isclose(corner[0], corner[1])


def test_a_plank_is_open_on_two_sides():
    occ = np.zeros((3, 9, 9), dtype=bool)
    occ[:, 4, 1:8] = True
    assert np.allclose(open_sides(occ)[1, 4, 4], (0, 0.5))


def test_the_light_strip_has_one_more_slice_and_never_a_clear_pixel():
    done, _ = R.export(shed())
    meta = done["meta"]
    light = np.asarray(Image.open(io.BytesIO(done["light"])))
    w, l, h = shed()["size"]
    assert light.shape == (l, w * (h + 1), 4) and (light[..., 3] == 255).all()
    made, _ = R.make(shed())
    foot = light[:, h * w :, 0] == 255
    assert (foot == (made.frames[0] != 0).any(axis=0)).all()
    assert meta["light"] == "shed_strip_light.png"


def test_tops_are_open_to_the_sky_and_eaves_give_shade():
    rec = one(at=[4, 4, 0], size=[4, 4, 6])
    rec["parts"].append({"name": "roof", "shape": "box", "at": [2, 2, 6], "size": [8, 8, 2], "colour": "red"})
    made, _ = R.make(rec)
    light = light_strip([made.frames[0] != 0]).reshape(12, 13, 12, 4)  # y, slice, x
    assert light[6, 7, 6, 2] == 255  # the roof
    assert light[7, 5, 6, 2] < light[7, 3, 6, 2] < 128 and light[7, 0, 6, 2] == 128  # the wall under it


def test_godot_and_the_web_page_use_the_same_numbers():
    js, shader = read("site/lit.js"), read("lit_stack.gdshader")
    pairs = {"base": "BASE", "side": "SIDE", "top": "TOP", "height": "HEIGHT", "light": "LIGHT_FROM", "outline": "OUTLINE",
             "outlineShade": "OUTLINE_SHADE", "shadow": "SHADOW", "shadowColour": "SHADOW_COLOUR", "shadowMove": "SHADOW_MOVE"}
    for name, constant in pairs.items():
        ours = numbers(re.search(rf"\b{name}: (\[[^\]]*\]|[\d.]+)", js)[1])
        theirs = numbers(re.search(rf"\b{constant} = (?:vec\d)?([^;]*);", shader)[1])
        assert ours == theirs, name
    script = read("lit_stack.gd")
    assert re.search(r"layers: (\d)", js)[1] == re.search(r"LAYERS := (\d)", script)[1]
    ours = numbers(js.split("const HOURS")[1].split("];")[0].split("the tint")[1])
    theirs = numbers(script.split("const HOURS")[1].split("\n]")[0].split("lit.js")[1])
    assert ours == theirs and len(ours) == 32
