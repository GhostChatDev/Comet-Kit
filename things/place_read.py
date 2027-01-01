"""The words of a place's recipe: ground, water, paths and the things that stand there. No Blender needed here."""
import json
import re
from pathlib import Path

from read import No, number, read, row

HERE = Path(__file__).resolve().parent
LOOKS = ("toy", "low", "smooth", "blocks", "clay", "candy", "felt", "anime", "paint", "crayon", "paper", "pixel")
PAINTED = ("anime", "paint", "crayon", "paper", "pixel")          # these carry their own light; the rest are lit by the sun
MOODS = ("day", "sunset", "night", "snow", "dream")
MOST = {"things": 60, "scatter": 8, "copies": 60, "points": 30, "kinds": 12}


def colour(v, what):
    if not (isinstance(v, str) and re.fullmatch("#[0-9a-fA-F]{6}", v)):
        raise No(f'{what} is written like "#7cab57", not {json.dumps(v)}.')


def thing_of(v):
    """A ready thing by name, or a thing recipe written into the place."""
    if isinstance(v, str):
        file = HERE / f"{v}.thing.json"
        if not re.fullmatch("[a-z]+", v) or not file.is_file():
            raise No(f"There is no ready thing {json.dumps(v)}: {', '.join(sorted(f.name.split('.')[0] for f in HERE.glob('*.thing.json')))}.")
        v = json.loads(file.read_text(encoding="utf8"))
    read(v)
    return v


def read_place(place):
    """Says in plain words what is wrong; gives back the place with every thing's recipe filled in."""
    if not isinstance(place, dict) or not isinstance(place.get("ground"), dict):
        raise No('A place is {"name": ..., "ground": {"size": [10, 10]}, "things": [...]}.')
    odd = set(place) - {"name", "ground", "water", "path", "things", "scatter", "sky", "mood"}
    if odd:
        raise No(f"A place knows no {', '.join(sorted(odd))}.")
    name = place.get("name", "place")
    if not (isinstance(name, str) and re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9 _-]{0,39}", name)):
        raise No('"name" is a short plain name, such as farm yard.')
    g = {"size": [10, 10], "colour": "#7cab57", "hills": 0.4, "flat": 3, "seed": 1, **place["ground"]}
    row(g["size"], 2, "ground size", 2, 40)
    colour(g["colour"], "ground colour")
    for key, low, high in (("hills", 0, 3), ("flat", 0, 20), ("seed", 0, 99999)):
        number(g[key], f"ground {key}", low, high)
    water = place.get("water")
    if water:
        row(water.get("at"), 2, "water at")
        number(water.get("radius"), "water radius", 0.3, 15)
    path = place.get("path")
    if path:
        if not isinstance(path.get("points"), list) or not 2 <= len(path["points"]) <= MOST["points"]:
            raise No(f"path points are 2 to {MOST['points']} places [x, y].")
        for p in path["points"]:
            row(p, 2, "a path point")
        number(path.get("wide", 0.6), "path wide", 0.2, 4)
    mood = place.get("mood", "day")
    if mood not in MOODS:
        raise No(f"mood is {', '.join(MOODS)}.")
    sky = place.get("sky")
    if sky is not None and (not isinstance(sky, list) or len(sky) != 2):
        raise No("sky is two colours: above and at the ground.")
    for c in sky or []:
        colour(c, "a sky colour")
    things, scatter = place.get("things", []), place.get("scatter", [])
    if not isinstance(things, list) or not isinstance(scatter, list) or len(things) > MOST["things"] or len(scatter) > MOST["scatter"]:
        raise No(f"things are {MOST['things']} at most, scatter {MOST['scatter']} at most.")
    stand, strew = [], []
    for t in things:
        row(t.get("at"), 2, "where a thing stands (at)")
        number(t.get("turn", 0), "turn", -360, 360)
        number(t.get("size", 1), "size", 0.2, 5)
        stand.append({**t, "thing": thing_of(t.get("thing"))})
    for s in scatter:
        number(s.get("count"), "scatter count", 1, MOST["copies"])
        number(s.get("seed", 1), "scatter seed", 0, 99999)
        number(s.get("size", 1), "size", 0.2, 5)
        strew.append({**s, "thing": thing_of(s.get("thing"))})
    if len({json.dumps(t["thing"], sort_keys=True) for t in stand + strew}) > MOST["kinds"]:
        raise No(f"{MOST['kinds']} kinds of thing in one place at most.")
    return {"name": name, "ground": g, "water": water, "path": path, "sky": sky, "mood": mood, "things": stand, "scatter": strew}
