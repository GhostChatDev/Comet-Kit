"""The words of a thing's recipe, checked before anything is built. No Blender needed here.

x: ahead (to the right in the picture), y: away from us, z: up. 1 = one body height of the hero; it stands on z 0.
"""
import json
import re


class No(Exception):
    """What is wrong with a recipe, in plain words."""


SHAPES = {
    "box": {"size"}, "ball": {"size"}, "tube": {"size", "top"}, "cone": {"size"}, "ring": {"size", "thick"},
    "turned": {"profile"}, "plate": {"outline", "deep"}, "pipe": {"path", "thick"},
}
PART = {"shape", "at", "turn", "colour", "round", "smooth", "bone", "cut", "mirror", "repeat", "name"}
MOST = {"parts": 160, "copies": 48, "points": 400, "bones": 40, "moves": 60, "colours": 32}
LOOKS = ("anime", "low", "paint", "toy", "pixel", "smooth", "blocks", "clay", "paper", "candy", "crayon", "felt")      # one recipe, many looks
DRAWN = ("anime", "low", "paint", "toy", "pixel", "clay", "paper", "candy", "crayon", "felt")



def number(v, what, low=-20.0, high=20.0):
    if isinstance(v, bool) or not isinstance(v, (int, float)) or not low <= v <= high:
        raise No(f"{what} is a number from {low:g} to {high:g}, not {json.dumps(v)}.")
    return float(v)


def row(v, n, what, low=-20.0, high=20.0):
    if not isinstance(v, list) or len(v) != n:
        raise No(f"{what} is {n} numbers in [ ], not {json.dumps(v)}.")
    return [number(x, what, low, high) for x in v]


def read(recipe):
    """Says in plain words what is wrong, before anything is built."""
    if not isinstance(recipe, dict) or not isinstance(recipe.get("parts"), list) or not recipe["parts"]:
        raise No('A recipe is {"name": ..., "colours": {...}, "parts": [...]} with one part at least.')
    odd = set(recipe) - {"name", "says", "colours", "parts", "bones", "moves", "use", "metres", "view", "tilt", "px", "face"}
    if odd:
        raise No(f"A recipe knows no {', '.join(sorted(odd))}.")
    for key in ("parts", "bones", "moves", "colours"):
        if len(recipe.get(key, [])) > MOST[key]:
            raise No(f"{len(recipe[key])} {key}; {MOST[key]} at most.")
    name = recipe.get("name", "thing")
    if not (isinstance(name, str) and re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9 _-]{0,39}", name)):
        raise No('"name" is a short plain name, such as red chest.')
    if "face" in recipe:
        row(recipe["face"], 4, "face", -360, 360)
    colours = recipe.get("colours", {})
    for name, c in colours.items():
        if not (isinstance(c, str) and len(c) == 7 and c[0] == "#" and all(x in "0123456789abcdefABCDEF" for x in c[1:])):
            raise No(f'The colour "{name}" is written like "#c8402f", not {json.dumps(c)}.')
    bones = recipe.get("bones", {})
    for name, b in bones.items():
        row(b.get("at"), 3, f'"at" of the bone "{name}"')
        if b.get("of") and b["of"] not in bones:
            raise No(f'The bone "{name}" hangs on "{b["of"]}", which is no bone.')
    for i, p in enumerate(recipe["parts"]):
        who = f'Part {i + 1}{" (" + str(p["name"]) + ")" if isinstance(p, dict) and p.get("name") else ""}'
        if not isinstance(p, dict) or p.get("shape") not in SHAPES:
            raise No(f"{who}: the shapes are {', '.join(SHAPES)}.")
        odd = set(p) - PART - SHAPES[p["shape"]]
        if odd:
            raise No(f"{who}: a {p['shape']} knows no {', '.join(sorted(odd))}. It knows {', '.join(sorted(PART | SHAPES[p['shape']]))}.")
        if not p.get("cut") and p.get("colour") not in colours:
            raise No(f'{who}: its colour {json.dumps(p.get("colour"))} is not among the colours: {", ".join(colours) or "none"}.')
        if p.get("bone") and p["bone"] not in bones:
            raise No(f'{who}: "{p["bone"]}" is no bone of this recipe.')
        row(p.get("at", [0, 0, 0]), 3, f"{who}: at")
        row(p.get("turn", [0, 0, 0]), 3, f"{who}: turn", -360, 360)
        if "size" in SHAPES[p["shape"]]:
            row(p.get("size"), 3, f"{who}: size", 0.004, 20)
        for key, least in (("profile", 2), ("outline", 3), ("path", 2)):
            if key in SHAPES[p["shape"]]:
                v = p.get(key)
                if not isinstance(v, list) or not least <= len(v) <= MOST["points"]:
                    raise No(f"{who}: {key} needs {least} to {MOST['points']} points.")
                for q in v:
                    row(q, 3 if key == "path" else 2, f"{who}: a point of {key}")
        for key in ("deep", "thick"):
            if key in SHAPES[p["shape"]]:
                number(p.get(key), f"{who}: {key}", 0.004, 10)
        if p.get("mirror", "") not in ("", "x", "y", "xy"):
            raise No(f'{who}: mirror is "x", "y" or "xy".')
        again = p.get("repeat")
        if again:
            number(again.get("count"), f"{who}: count", 2, MOST["copies"])
            if again.get("round_about") not in (None, "x", "y", "z"):
                raise No(f'{who}: round_about is "x", "y" or "z".')
            for key in ("step", "middle"):
                row(again.get(key, [0, 0, 0]), 3, f"{who}: {key}")
    for name, m in recipe.get("moves", {}).items():
        number(m.get("seconds"), f'"seconds" of the move "{name}"', 0.1, 10)
        for bone, keys in m.get("keys", {}).items():
            if bone not in bones:
                raise No(f'The move "{name}" moves "{bone}", which is no bone.')
            for k in keys:
                number(k.get("at"), f'{name}, {bone}: "at" of a key', 0, 1)
