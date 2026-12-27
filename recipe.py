#!/usr/bin/env python3
"""Recipes: a small JSON text in, a sprite strip out. The format is in RECIPES.md.

Every function takes plain values and gives (result, problems). `problems` is a list of
sentences; when it is not empty the result is None, and nothing was changed or written.

  check(recipe)                      -> the recipe itself
  make(recipe)                       -> Made: voxels per frame, clips, states
  change(recipe, "roof", {"colour": "blue"})  -> a new recipe; the old one is untouched
  export(recipe)                     -> {"png": bytes, "light": bytes, "meta": dict}

  python3 recipe.py my_barn.json --out art/my_barn_strip.png
"""

from __future__ import annotations

import argparse
import copy
import io
import json
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image

from carve import pack, pack_frames
from light import glow_spots, light_strip
from recipe_rules import MAX_STRIP_TALL, MAX_WORK, find_problems
from recipe_shapes import build_frame

SQUASH = 0.62  # how flat the ground looks: the camera pitch
SPACING = 0.86  # how far each slice is lifted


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
    turning: dict[str, list[int]] = {}  # parts with the very same turn move as one
    for i, part in enumerate(recipe["parts"]):
        if part.get("turn", {}).get("steps", 1) > 1:
            turning.setdefault(json.dumps(part["turn"], sort_keys=True), []).append(i)
    for state in states:
        first = len(frames)
        frames.append((state, {}))
        if state is not None:
            firsts[state] = first
        for numbers in turning.values():
            shown = [i for i in numbers if state is None or state in recipe["parts"][i].get("in", [state])]
            if not shown:
                continue
            turn = recipe["parts"][shown[0]]["turn"]
            start, end = turn.get("from", 0), turn.get("to", 0)
            last = turn["steps"] if turn.get("loop", True) else turn["steps"] - 1
            clip = [first]
            for step in range(1, turn["steps"]):
                clip.append(len(frames))
                frames.append((state, dict.fromkeys(shown, start + (end - start) * step / last)))
            for i in shown:
                name = recipe["parts"][i]["name"]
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


def _find_part(recipe: dict, part: str) -> list[int]:
    """The numbers of the pieces called `part`. "roof#2" is the second piece called roof."""
    name, _, nth = part.rpartition("#") if "#" in part else (part, "", "")
    found = [i for i, p in enumerate(recipe["parts"]) if p["name"] == name]
    if nth.isdigit():
        return found[int(nth) - 1 : int(nth)] if int(nth) > 0 else []
    return found


def change(recipe: Any, part: str, new: Any) -> tuple[dict | None, list[str]]:
    """A copy of the recipe with one part changed. Every other part keeps its voxels.

    `new` holds the words of a part, such as colour, size or at. None takes a word away.
    A new size without "at" keeps the part centred where it stands, with its foot on
    the same height.
    """
    problems = find_problems(recipe)
    if problems:
        return None, problems
    if not isinstance(new, dict) or not new or "name" in new:
        return None, ['say what to change, like {"colour": "blue"}; the name of a part stays']
    pieces = _find_part(recipe, str(part))
    if not pieces:
        names = ", ".join(dict.fromkeys(p["name"] for p in recipe["parts"]))
        return None, [f"there is no part {str(part)!r}: the parts are {names}"]
    if len(pieces) > 1 and not set(new) <= {"colour", "noise", "seed", "in", "glow", "shadow"}:
        return None, [f'{part!r} has {len(pieces)} pieces: change the size or place of one, like "{part}#1"']
    changed = copy.deepcopy(recipe)
    for i in pieces:
        piece = changed["parts"][i]
        old_at, old_size = piece["at"], piece["size"]
        for key, value in copy.deepcopy(new).items():
            if value is None:
                piece.pop(key, None)
            else:
                piece[key] = value
        if "size" in new and "at" not in new and not find_problems(changed):
            middle = [old_at[k] + (old_size[k] - piece["size"][k]) // 2 for k in (0, 1)]
            piece["at"] = [*middle, old_at[2]]
    return check(changed)


def _png(rgba: np.ndarray) -> bytes:
    out = io.BytesIO()
    Image.fromarray(rgba, mode="RGBA").save(out, format="PNG")
    return out.getvalue()


def export(recipe: Any) -> tuple[dict | None, list[str]]:
    """The strip and its light strip as PNG bytes, and the JSON that goes beside them.

    Colours are exact: nothing is baked in, the viewer adds the light.
    """
    made, problems = make(recipe)
    if made is None:
        return None, problems
    strip = pack_frames([pack(rgb, rgb != 0, shade=False) for rgb in made.frames])
    w, l, h = recipe["size"]
    meta: dict[str, Any] = {
        "name": made.name, "count": strip.count, "slice_w": strip.slice_w, "slice_h": strip.slice_h,
        "strip_w": int(strip.rgba.shape[1]), "strip_h": int(strip.rgba.shape[0]),
        "squash": SQUASH, "spacing": SPACING,
    }
    if len(made.frames) > 1:
        meta["frames"] = len(made.frames)
        meta["fps"] = recipe.get("fps", 8)
    if made.clips:
        meta["clips"] = made.clips
    if made.states:
        meta["states"] = made.states
    meta["source"] = {"w": w, "l": l, "h": h, "recipe": recipe}
    meta["light"] = f"{made.name}_strip_light.png"
    # Parts that turn by themselves, like blades high up, throw no shadow at the foot.
    still = [i for i, p in enumerate(recipe["parts"]) if p.get("shadow", p.get("turn", {}).get("steps", 1) == 1)]
    glowing = [np.isin(owner, [i for i, p in enumerate(recipe["parts"]) if p.get("glow")]) for owner in made.owners]
    if any(glow.any() for glow in glowing):
        meta["glow"] = [glow_spots(rgb, glow) for rgb, glow in zip(made.frames, glowing)]
    light = light_strip([rgb != 0 for rgb in made.frames], [np.isin(owner, still) for owner in made.owners], glowing)
    return {"png": _png(strip.rgba), "light": _png(light), "meta": meta}, []


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Build a sprite strip from a recipe.")
    ap.add_argument("recipe", type=Path, help="the recipe, a JSON file")
    ap.add_argument("--out", type=Path, default=None, help="strip PNG (default: art/<name>_strip.png)")
    args = ap.parse_args(argv)
    try:
        recipe = json.loads(args.recipe.read_text(encoding="utf-8"))
    except (OSError, ValueError) as err:
        print(f"problem   could not read {args.recipe} as JSON: {err}\nresult    FAIL")
        return 1
    done, problems = export(recipe)
    if done is None:
        print("\n".join(f"problem   {p}" for p in problems) + "\nresult    FAIL")
        return 1
    meta = done["meta"]
    out = args.out or Path(__file__).resolve().parent / "art" / f"{meta['name']}_strip.png"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_bytes(done["png"])
    light = out.with_name(f"{out.stem}_light.png")
    light.write_bytes(done["light"])
    meta["light"] = light.name
    out.with_suffix(".json").write_text(json.dumps(meta, indent=2) + "\n", encoding="utf-8")
    print(f"strip     {meta['count']} slices of {meta['slice_w']}x{meta['slice_h']}, {meta.get('frames', 1)} frame(s)")
    print(f"art       {out}\nresult    PASS")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
