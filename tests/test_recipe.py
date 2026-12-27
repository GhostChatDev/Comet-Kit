"""Recipes: exact voxels and colours, changes that touch one part only, clear refusals."""

from __future__ import annotations

import numpy as np
import pytest

import recipe as R
from recipe_rules import MAX_SIDE


def one(**part) -> dict:
    """A recipe of a single red part in a 12 x 12 x 12 grid."""
    base = {"name": "a", "shape": "box", "at": [2, 2, 0], "size": [8, 8, 8], "colour": "#aa2211"}
    return {"name": "t", "size": [12, 12, 12], "parts": [{**base, **part}]}


def voxels(rec: dict, frame: int = 0) -> np.ndarray:
    made, problems = R.make(rec)
    assert problems == []
    return made.frames[frame]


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


def test_noise_is_the_same_every_time_and_only_changes_brightness():
    a, b = voxels(one(noise=0.1)), voxels(one(noise=0.1))
    assert (a == b).all() and len(np.unique(a)) == 4  # empty, the exact colour, one darker, one lighter
    assert 0xAA2211 in a
    assert (voxels(one(noise=0.1, seed=5)) != a).any()


def test_a_turning_part_makes_frames_and_a_clip():
    turn = {"axis": "y", "pivot": [6, 6, 6], "to": 90, "steps": 3}
    rec = one(at=[5, 5, 1], size=[2, 2, 10], turn=turn)
    made, _ = R.make(rec)
    assert made.clips == {"a": [0, 1, 2]} and len(made.frames) == 3
    rec["parts"][0]["turn"]["loop"] = False
    door, _ = R.make(rec)
    assert (door.frames[2] == np.rot90(door.frames[0], axes=(0, 2))).all()


def test_states_show_their_own_parts():
    rec = one()
    rec["states"] = ["seed", "ripe"]
    rec["parts"].append({"name": "fruit", "shape": "box", "at": [5, 5, 8], "size": [2, 2, 2], "colour": "yellow", "in": ["ripe"]})
    made, problems = R.make(rec)
    assert problems == [] and made.states == {"seed": 0, "ripe": 1} and len(made.frames) == 2
    assert (voxels(rec, 0) != 0).sum() + 8 == (voxels(rec, 1) != 0).sum()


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
    (one(cut=True), "nothing is left"), (one(seed=-1), '"seed"'), (one(top="a"), '"top"'),
]


@pytest.mark.parametrize("bad, words", BAD, ids=range(len(BAD)))
def test_bad_recipes_get_a_sentence_and_never_a_crash(bad, words):
    for run in (R.check, R.make):
        result, problems = run(bad)
        assert result is None and any(words in p for p in problems), problems


def test_too_much_work_is_refused():
    part = {"at": [0, 0, 0], "size": [64, 64, 64], "mirror": "xy", "repeat": {"count": 64, "step": [0, 0, 0]}}
    assert "too much work" in R.make({**one(**part), "size": [64, 64, 64]})[1][0]
