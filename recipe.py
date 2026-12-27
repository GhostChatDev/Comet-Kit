"""Recipes: a small JSON text in, a sprite strip out.

Every function takes plain values and gives (result, problems). `problems` is a list of
sentences; when it is not empty the result is None, and nothing was changed or written.

  check(recipe)                      -> the recipe itself
  make(recipe)                       -> Made: voxels per frame, clips, states
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

import numpy as np

from recipe_rules import MAX_STRIP_TALL, MAX_WORK, find_problems
from recipe_shapes import build_frame


@dataclass(frozen=True)
class Made:
    """The voxels of a recipe. frames[i] is (height, length, width) of 0xRRGGBB, 0 is empty."""

    name: str
    frames: list[np.ndarray]
    owners: list[np.ndarray]  # for each voxel the number of its part in recipe["parts"], -1 for none
    clips: dict[str, list[int]]  # a turning part's name -> its frames
    states: dict[str, int]  # a state's name -> its first frame


def _plan(recipe: dict) -> tuple[list[tuple[str | None, dict[int, float]]], dict, dict]:
    """Which frames to build: (state, angle per part), plus the clips and states that name them."""
    states = recipe.get("states") or [None]
    frames: list[tuple[str | None, dict[int, float]]] = []
    clips: dict[str, list[int]] = {}
    firsts: dict[str, int] = {}
    turning: dict[str, list[int]] = {}
    for i, part in enumerate(recipe["parts"]):
        if part.get("turn", {}).get("steps", 1) > 1:
            turning.setdefault(part["name"], []).append(i)
    for state in states:
        first = len(frames)
        frames.append((state, {}))
        if state is not None:
            firsts[state] = first
        for name, numbers in turning.items():
            shown = [i for i in numbers if state is None or state in recipe["parts"][i].get("in", [state])]
            if not shown:
                continue
            clip = [first]
            for step in range(1, max(recipe["parts"][i]["turn"]["steps"] for i in shown)):
                angles = {}
                for i in shown:
                    turn = recipe["parts"][i]["turn"]
                    last = turn["steps"] if turn.get("loop", True) else turn["steps"] - 1
                    start, end = turn.get("from", 0), turn.get("to", 0)
                    angles[i] = start + (end - start) * min(step, last) / last
                clip.append(len(frames))
                frames.append((state, angles))
            clips[name if state is None else f"{state}_{name}"] = clip
    return frames, clips, firsts


def check(recipe: Any) -> tuple[dict | None, list[str]]:
    """Is this a recipe that can be made? Gives it back, or None and what is wrong with it."""
    problems = make(recipe)[1]
    return (None if problems else recipe), problems


def make(recipe: Any) -> tuple[Made | None, list[str]]:
    """Build the voxels of every frame."""
    problems = find_problems(recipe)
    if problems:
        return None, problems
    plan, clips, states = _plan(recipe)
    if len(plan) * recipe["size"][1] > MAX_STRIP_TALL:
        return None, [f"{len(plan)} frames of length {recipe['size'][1]} make a strip over {MAX_STRIP_TALL} px tall: "
                      'use fewer "steps", fewer "states" or a shorter size']
    work = sum(int(np.prod(p["size"])) * p.get("repeat", {}).get("count", 1) * 2 ** len(p.get("mirror", ""))
               for p in recipe["parts"])
    if work * len(plan) > MAX_WORK:
        return None, ["this recipe is too much work to build: use fewer or smaller parts, copies or frames"]
    built = [build_frame(recipe, state, angles) for state, angles in plan]
    w, l, h = recipe["size"]
    out = sorted(set().union(*(sticks for _, _, sticks in built)))
    problems = [f"part {recipe['parts'][i]['name']!r} sticks out of the size {w} x {l} x {h}: "
                "move it, make it smaller or make the size bigger" for i in out]
    for (state, _), (rgb, _, _) in zip(plan, built):
        if not rgb.any():
            problems.append("nothing is left to draw" + (f" in the state {state!r}" if state else ""))
    if problems:
        return None, list(dict.fromkeys(problems))
    return Made(recipe["name"], [b[0] for b in built], [b[1] for b in built], clips, states), []
