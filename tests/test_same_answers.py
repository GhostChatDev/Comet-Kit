"""The shared cases of tests/same_answers.json, on the Python side.

tests/same_answers.test.mjs holds the web page and the AI tools against the same file.
"""

from __future__ import annotations

import pytest

import recipe as R
from same_answers import shared_cases

CASES = shared_cases()


@pytest.mark.parametrize("name", CASES["voxels"])
def test_a_voxel_case_can_be_made(name):
    made, problems = R.make(CASES["voxels"][name])
    assert problems == [] and all(frame.any() for frame in made.frames)


@pytest.mark.parametrize("name", CASES["good"])
def test_a_good_recipe_passes(name):
    assert R.check(CASES["good"][name])[1] == []


@pytest.mark.parametrize("group, name", [(g, n) for g in ("bad", "build") for n in CASES[g]])
def test_a_wrong_recipe_gets_a_sentence(group, name):
    result, problems = R.check(CASES[group][name])
    assert result is None and problems and all(isinstance(p, str) and p for p in problems)
    # "bad" breaks a rule before anything is built; "build" passes the rules and fails in make().
    assert bool(R.find_problems(CASES[group][name])) is (group == "bad")
