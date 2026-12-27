"""The rules of a recipe: what may be in it, and one clear sentence for each mistake.

RECIPES.md is the one-page guide of the format. `find_problems` never raises on bad
input: whatever an app or a person hands in, the answer is a list of sentences.
"""

from __future__ import annotations

import re
from typing import Any

MAX_SIDE = 64
MAX_PARTS = 200
MAX_COPIES = 64
MAX_COLOURS = 64
MAX_STATES = 8
MAX_STEPS = 16
MAX_STRIP_TALL = 4096  # frames x length: some phones hold no taller picture
MAX_NOISE = 0.3
MAX_WORK = 60_000_000  # voxels looked at for all copies in all frames

SHAPES = ("box", "cylinder", "cone", "sphere", "gable", "lattice")
RECIPE_KEYS = ("name", "size", "palette", "parts", "states", "fps")
PART_KEYS = ("name", "shape", "at", "size", "colour", "along", "top", "round", "noise", "seed",
             "cut", "mirror", "repeat", "turn", "in", "glow", "shadow")
REPEAT_KEYS = ("count", "step", "turn", "axis", "pivot")
TURN_KEYS = ("axis", "pivot", "from", "to", "steps", "loop")

# Plain colour words that work without a palette entry.
WORDS = {
    "red": 0xB5402F, "orange": 0xD9822B, "yellow": 0xE8C547, "green": 0x5C8F3E, "blue": 0x3F6FA8,
    "purple": 0x7D5BA6, "pink": 0xD98BA0, "brown": 0x7A5230, "white": 0xEDE6D6, "grey": 0x8B8F94,
    "gray": 0x8B8F94, "black": 0x26262B,
}


def _number(value: Any) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool) and abs(value) <= 1000


def _whole(value: Any) -> bool:
    return isinstance(value, int) and not isinstance(value, bool) and abs(value) <= 1000


def _three(value: Any, test) -> bool:
    return isinstance(value, (list, tuple)) and len(value) == 3 and all(test(v) for v in value)


def colour_value(colour: Any, palette: dict) -> int | None:
    """0xRRGGBB of a palette name, a plain colour word or "#rrggbb". None when it is none of them."""
    if not isinstance(colour, str):
        return None
    raw = palette.get(colour, colour)
    if isinstance(raw, str) and re.fullmatch(r"#[0-9a-fA-F]{6}", raw):
        return int(raw[1:], 16)
    return WORDS.get(colour) if colour not in palette else None


def _unknown(keys, allowed, where: str) -> list[str]:
    return [f"{where} has the unknown word {str(k)!r}: use one of {', '.join(allowed)}"
            for k in keys if k not in allowed]


def _turn_problems(turn: Any, who: str) -> list[str]:
    if not isinstance(turn, dict):
        return [f'{who}: "turn" must look like {{"axis": "y", "pivot": [8, 1, 20], "to": 90, "steps": 6}}']
    out = _unknown(turn, TURN_KEYS, f'{who}: "turn"')
    if turn.get("axis") not in ("x", "y", "z"):
        out.append(f'{who}: "turn" needs an "axis": "x", "y" or "z"')
    if not _three(turn.get("pivot"), _number):
        out.append(f'{who}: "turn" needs a "pivot" of three numbers [x, y, z]')
    for key in ("from", "to"):
        if not _number(turn.get(key, 0)) or abs(turn.get(key, 0)) > 360:
            out.append(f'{who}: "{key}" is an angle from -360 to 360')
    if not _whole(turn.get("steps", 1)) or not 1 <= turn.get("steps", 1) <= MAX_STEPS:
        out.append(f'{who}: "steps" is a whole number from 1 to {MAX_STEPS}')
    if not isinstance(turn.get("loop", True), bool):
        out.append(f'{who}: "loop" is true or false')
    return out


def _repeat_problems(repeat: Any, who: str) -> list[str]:
    if not isinstance(repeat, dict):
        return [f'{who}: "repeat" must look like {{"count": 4, "step": [0, 3, 0]}}']
    out = _unknown(repeat, REPEAT_KEYS, f'{who}: "repeat"')
    if not _whole(repeat.get("count")) or not 1 <= repeat["count"] <= MAX_COPIES:
        out.append(f'{who}: "repeat" needs a "count" from 1 to {MAX_COPIES}')
    if "step" not in repeat and "turn" not in repeat:
        out.append(f'{who}: "repeat" needs a "step" [x, y, z], or a "turn" in degrees with "axis" and "pivot"')
    if "step" in repeat and not _three(repeat["step"], _whole):
        out.append(f'{who}: the "step" of "repeat" is three whole numbers [x, y, z]')
    if "turn" in repeat:
        if not _number(repeat["turn"]):
            out.append(f'{who}: the "turn" of "repeat" is an angle in degrees')
        if repeat.get("axis") not in ("x", "y", "z") or not _three(repeat.get("pivot"), _number):
            out.append(f'{who}: a "repeat" that turns needs an "axis" and a "pivot" [x, y, z]')
    return out


def _part_problems(part: dict, who: str, palette: dict, states: list) -> list[str]:
    out = _unknown(part, PART_KEYS, who)
    if part.get("shape") not in SHAPES:
        out.append(f'{who}: "shape" must be one of {", ".join(SHAPES)}')
    if not _three(part.get("at"), _whole):
        out.append(f'{who}: "at" must be three whole numbers [x, y, z], the low corner')
    if not _three(part.get("size"), _whole) or not all(1 <= v <= MAX_SIDE for v in part["size"]):
        out.append(f'{who}: "size" must be three whole numbers [width, length, height] from 1 to {MAX_SIDE}')
    for key in ("cut", "glow", "shadow"):
        if not isinstance(part.get(key, False), bool):
            out.append(f'{who}: "{key}" is true or false')
    if part.get("cut") is not True:
        value = colour_value(part.get("colour"), palette)
        if value is None:
            known = ", ".join([str(k) for k in palette][:12]) or "none yet"
            out.append(f'{who}: colour {part.get("colour")!r} is unknown: use a palette name ({known}) or "#rrggbb"')
    if part.get("along", "z") not in ("x", "y", "z") or (part.get("shape") == "gable" and part.get("along") == "z"):
        out.append(f'{who}: "along" is "x", "y" or "z" (for a gable the ridge runs along "x" or "y")')
    if not _number(part.get("top", 0)) or not 0 <= part.get("top", 0) <= 1:
        out.append(f'{who}: "top" is a number from 0 (a point) to 1 (as wide as the foot)')
    if not _number(part.get("round", 0)) or not 0 <= part.get("round", 0) <= MAX_SIDE / 2:
        out.append(f'{who}: "round" is a number from 0 to {MAX_SIDE / 2:g} (rounded box edge radius)')
    if not _number(part.get("noise", 0)) or not 0 <= part.get("noise", 0) <= MAX_NOISE:
        out.append(f'{who}: "noise" is a number from 0 to {MAX_NOISE}')
    if not _whole(part.get("seed", 0)) or not part.get("seed", 0) >= 0:
        out.append(f'{who}: "seed" is a whole number from 0 to 1000')
    if part.get("mirror", "x") not in ("x", "y", "xy"):
        out.append(f'{who}: "mirror" is "x", "y" or "xy"')
    if "repeat" in part:
        out += _repeat_problems(part["repeat"], who)
    if "turn" in part:
        out += _turn_problems(part["turn"], who)
    if "in" in part:
        inside = part["in"]
        if not isinstance(inside, list) or not inside or any(s not in states for s in inside):
            known = ", ".join(map(str, states)) or 'none: add "states" to the recipe'
            out.append(f'{who}: "in" lists the states that show it (states: {known})')
    return out


def find_problems(recipe: Any) -> list[str]:
    """Every mistake in a recipe, one sentence each. Empty means it can be made."""
    if not isinstance(recipe, dict):
        return ["a recipe must be an object with name, size, palette and parts"]
    out = _unknown(recipe, RECIPE_KEYS, "the recipe")
    name = recipe.get("name")
    if not isinstance(name, str) or not re.fullmatch(r"[A-Za-z0-9_-]{1,40}", name):
        out.append('the recipe needs a "name" of up to 40 letters, numbers, _ or -')
    size = recipe.get("size")
    if not _three(size, _whole) or not all(1 <= v <= MAX_SIDE for v in size):
        out.append(f'the recipe needs a "size" [width, length, height], whole numbers from 1 to {MAX_SIDE}')
    palette = recipe.get("palette", {})
    if not isinstance(palette, dict) or len(palette) > MAX_COLOURS:
        out.append(f'"palette" must be an object of at most {MAX_COLOURS} colours, like {{"red": "#b5402f"}}')
        palette = {}
    for key, raw in palette.items():
        if not isinstance(raw, str) or not re.fullmatch(r"#[0-9a-fA-F]{6}", raw):
            out.append(f'palette colour {str(key)!r} must be written like "#b5402f"')
    states = recipe.get("states", [])
    if not isinstance(states, list) or len(states) > MAX_STATES or not all(
            isinstance(s, str) and re.fullmatch(r"[A-Za-z0-9_-]{1,40}", s) for s in states) or len(set(states)) != len(states):
        out.append(f'"states" must be a list of at most {MAX_STATES} different names')
        states = []
    if not _number(recipe.get("fps", 8)) or not 0 < recipe.get("fps", 8) <= 60:
        out.append('"fps" is a number above 0 and up to 60')
    parts = recipe.get("parts")
    if not isinstance(parts, list) or not 1 <= len(parts) <= MAX_PARTS:
        return out + [f'the recipe needs "parts", a list of 1 to {MAX_PARTS}']
    for i, part in enumerate(parts, start=1):
        if not isinstance(part, dict) or not isinstance(part.get("name"), str) or not part["name"].strip():
            out.append(f'part {i} must be an object with a "name"')
            continue
        out += _part_problems(part, f"part {part['name']!r}", palette, states)
    return out
