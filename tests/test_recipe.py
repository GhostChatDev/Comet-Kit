"""Recipes: exact voxels and colours, changes that touch one part only, clear refusals."""

from __future__ import annotations

import copy
import io
import json
import re
from pathlib import Path

import numpy as np
import pytest
from PIL import Image

import recipe as R
from recipe_rules import MAX_SIDE


ROOT = Path(__file__).resolve().parent.parent


def shed() -> dict:
    return json.loads(re.search(r"```json\n(.*?)```", (ROOT / "RECIPES.md").read_text(encoding="utf-8"), re.S)[1])


def one(**part) -> dict:
    """A recipe of a single red part in a 12 x 12 x 12 grid."""
    base = {"name": "a", "shape": "box", "at": [2, 2, 0], "size": [8, 8, 8], "colour": "#aa2211"}
    return {"name": "t", "size": [12, 12, 12], "parts": [{**base, **part}]}


def voxels(rec: dict, frame: int = 0) -> np.ndarray:
    made, problems = R.make(rec)
    assert problems == []
    return made.frames[frame]


def test_the_guide_fits_an_ai_and_its_example_works():
    text = (ROOT / "RECIPES.md").read_text(encoding="utf-8")
    assert len(re.findall(r"\w+|[^\w\s]", text)) <= 1000  # words and signs: close to what a model counts
    assert R.check(shed()) == (shed(), [])


def test_a_box_is_exact_in_place_and_colour():
    rgb = voxels(one(at=[1, 2, 3], size=[4, 5, 6]))
    z, y, x = np.nonzero(rgb)
    assert (x.min(), x.max(), y.min(), y.max(), z.min(), z.max()) == (1, 4, 2, 6, 3, 8)
    assert len(z) == 4 * 5 * 6 and set(rgb[rgb != 0]) == {0xAA2211}


@pytest.mark.parametrize("shape", ["cylinder", "cone", "sphere", "gable", "box"])
def test_every_shape_fills_its_box_and_is_even_on_both_sides(shape):
    rgb = voxels(one(shape=shape)) != 0
    z, y, x = np.nonzero(rgb)
    assert (x.min(), x.max(), y.min(), y.max(), z.min(), z.max()) == (2, 9, 2, 9, 0, 7)
    assert (rgb == rgb[:, :, ::-1]).all() and (rgb == rgb[:, ::-1, :]).all()


def test_a_well_keeps_its_hollow_and_its_water():
    rec = one(shape="cylinder")
    rec["parts"] += [
        {"name": "hole", "shape": "cylinder", "at": [4, 4, 2], "size": [4, 4, 6], "cut": True},
        {"name": "water", "shape": "cylinder", "at": [4, 4, 2], "size": [4, 4, 2], "colour": "blue"},
    ]
    rgb = voxels(rec)
    assert rgb[3, 6, 6] == 0x3F6FA8 and (rgb[4:, 5:7, 5:7] == 0).all() and rgb[7, 6, 2] == 0xAA2211


def test_mirror_repeat_and_ring():
    small = {"at": [1, 1, 0], "size": [2, 2, 2]}
    assert (voxels(one(**small, mirror="xy")) != 0).sum() == 4 * 8
    assert (voxels(one(**small, repeat={"count": 3, "step": [3, 0, 0]})) != 0).sum() == 3 * 8
    ring = voxels(one(at=[5, 5, 6], size=[2, 2, 6], repeat={"count": 4, "turn": 90, "axis": "y", "pivot": [6, 6, 6]}))
    assert (ring == np.rot90(ring, axes=(0, 2))).all()


def test_a_lattice_has_bars_and_holes():
    rgb = voxels(one(shape="lattice", at=[1, 5, 1], size=[7, 1, 7]))[1:8, 5, 1:8] != 0
    assert rgb[0].all() and rgb[-1].all() and rgb[:, 0].all() and rgb[:, 3].all()
    assert not rgb[1:3, 1:3].any() and not rgb[4:6, 4:6].any()


def test_noise_is_the_same_every_time_and_only_changes_brightness():
    a, b = voxels(one(noise=0.1)), voxels(one(noise=0.1))
    assert (a == b).all() and len(np.unique(a)) == 4  # empty, the exact colour, one darker, one lighter
    assert 0xAA2211 in a
    assert (voxels(one(noise=0.1, seed=5)) != a).any()


@pytest.mark.parametrize("new", [{"colour": "blue"}, {"size": [20, 18, 6]}, {"size": [24, 20, 12], "colour": "#123456"},
                                 {"noise": 0.2}, {"at": [1, 1, 12]}, {"shape": "box"}])
def test_change_leaves_every_other_part_as_it_was(new):
    before = shed()
    kept = copy.deepcopy(before)
    after, problems = R.change(before, "roof", new)
    assert problems == [] and before == kept and after != before
    old, _ = R.make(before)
    fresh, _ = R.make(after)
    roof = 1
    for a, b, oa, ob in zip(old.frames, fresh.frames, old.owners, fresh.owners):
        others = (oa != roof) & (ob != roof)
        assert (a[others] == b[others]).all() and (oa[others] == ob[others]).all()
        assert (a != b).any()
    assert [p for p in after["parts"] if p["name"] != "roof"] == [p for p in before["parts"] if p["name"] != "roof"]


def test_a_new_size_keeps_the_middle_and_the_foot():
    after, _ = R.change(shed(), "roof", {"size": [20, 18, 6]})
    assert after["parts"][1]["at"] == [2, 1, 10]


def test_change_says_what_is_wrong():
    assert "the parts are wall, roof" in R.change(shed(), "chimney", {"colour": "red"})[1][0]
    assert "unknown" in R.change(shed(), "roof", {"colour": "reddish"})[1][0]
    assert "sticks out" in R.change(shed(), "roof", {"size": [24, 20, 20]})[1][0]
    rec = shed()
    rec["parts"][2]["name"] = "wall"
    assert "2 pieces" in R.change(rec, "wall", {"size": [2, 2, 2]})[1][0]
    assert R.change(rec, "wall#1", {"size": [16, 14, 10]})[1] == []


def test_a_turning_part_makes_frames_and_a_clip():
    turn = {"axis": "y", "pivot": [6, 6, 6], "to": 90, "steps": 3}
    rec = one(at=[5, 5, 1], size=[2, 2, 10], turn=turn)
    made, _ = R.make(rec)
    assert made.clips == {"a": [0, 1, 2]} and len(made.frames) == 3
    rec["parts"][0]["turn"]["loop"] = False
    door, _ = R.make(rec)
    assert (door.frames[2] == np.rot90(door.frames[0], axes=(0, 2))).all()


def test_parts_with_the_same_turn_move_as_one():
    turn = {"axis": "y", "pivot": [6, 6, 6], "to": 90, "steps": 4}
    rec = one(at=[5, 5, 6], size=[2, 2, 5], turn=turn)
    rec["parts"].append({**rec["parts"][0], "name": "sail", "at": [7, 5, 6], "colour": "white"})
    made, _ = R.make(rec)
    assert len(made.frames) == 4 and made.clips["a"] == made.clips["sail"] == [0, 1, 2, 3]
    rec["parts"][1]["turn"] = {**turn, "to": 180}
    assert len(R.make(rec)[0].frames) == 7  # another turn has frames of its own


def test_states_show_their_own_parts():
    rec = one()
    rec["states"] = ["seed", "ripe"]
    rec["parts"].append({"name": "fruit", "shape": "box", "at": [5, 5, 8], "size": [2, 2, 2], "colour": "yellow", "in": ["ripe"]})
    done, problems = R.export(rec)
    assert problems == [] and done["meta"]["states"] == {"seed": 0, "ripe": 1} and done["meta"]["frames"] == 2
    assert (voxels(rec, 0) != 0).sum() + 8 == (voxels(rec, 1) != 0).sum()


def test_export_keeps_every_voxel_and_its_exact_colour():
    rec = shed()
    done, _ = R.export(rec)
    meta, rgb = done["meta"], voxels(rec)
    strip = np.asarray(Image.open(io.BytesIO(done["png"]))).astype(np.int32)
    w, l, h = rec["size"]
    assert strip.shape == (l, w * h, 4) == (meta["strip_h"], meta["strip_w"], 4)
    packed = (strip[..., 0] << 16 | strip[..., 1] << 8 | strip[..., 2]) * (strip[..., 3] > 0)
    for z in range(h):
        assert (packed[:, z * w : (z + 1) * w] == rgb[z]).all()
    assert R.check(meta["source"]["recipe"])[1] == []  # a strip can be opened and changed again


BAD = [
    (None, "must be an object"), ([], "must be an object"), ({}, '"name"'),
    ({**one(), "size": [MAX_SIDE + 1, 8, 8]}, "from 1 to 64"), ({**one(), "extra": 1}, "unknown word"),
    ({**one(), "parts": []}, "a list of 1"), ({**one(), "parts": ["x"]}, "part 1 must be"),
    ({**one(), "palette": {"red": "red"}}, "must be written like"), ({**one(), "states": ["a", "a"]}, "different names"),
    (one(shape="blob"), '"shape" must be one of'), (one(color="red"), "unknown word 'color'"),
    (one(colour=None), "is unknown"), (one(size=[0, 1, 1]), "whole numbers"), (one(size=[1.5, 1, 1]), "whole numbers"),
    (one(at=[float("nan"), 0, 0]), '"at"'), (one(at=[10**400, 0, 0]), '"at"'), (one(at=[9, 0, 0]), "sticks out"),
    (one(at=[500, 0, 0]), "sticks out"), (one(repeat={"count": 3}), '"step"'), (one(repeat=3), '"repeat"'),
    (one(turn={"axis": "q", "pivot": [0, 0, 0]}), '"axis"'), (one(turn=5), '"turn"'), (one(noise=2), '"noise"'),
    (one(mirror=[1]), '"mirror"'), (one(shape="gable", along="z"), "ridge"), (one(**{"in": ["x"]}), "states"),
    (one(cut=True), "nothing is left"), (one(glow=1), '"glow"'), (one(seed=-1), '"seed"'), (one(top="a"), '"top"'),
]


@pytest.mark.parametrize("bad, words", BAD, ids=range(len(BAD)))
def test_bad_recipes_get_a_sentence_and_never_a_crash(bad, words):
    for run in (R.check, R.make, R.export):
        result, problems = run(bad)
        assert result is None and any(words in p for p in problems), problems
    assert R.change(bad, "a", {"colour": "red"})[0] is None


def test_too_much_work_is_refused():
    part = {"at": [0, 0, 0], "size": [64, 64, 64], "mirror": "xy", "repeat": {"count": 64, "step": [0, 0, 0]}}
    assert "too much work" in R.make({**one(**part), "size": [64, 64, 64]})[1][0]


def test_the_command_writes_a_strip_or_says_what_is_wrong(tmp_path, capsys):
    good, bad = tmp_path / "shed.json", tmp_path / "bad.json"
    good.write_text(json.dumps(shed()))
    bad.write_text("{")
    assert R.main([str(good), "--out", str(tmp_path / "shed_strip.png")]) == 0
    assert json.loads((tmp_path / "shed_strip.json").read_text())["count"] == 22
    assert R.main([str(bad)]) == 1
    assert "could not read" in capsys.readouterr().out
