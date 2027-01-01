#!/usr/bin/env python3
"""A 2D game background in layers that scroll and repeat sideways. Needs only numpy and pillow.

    python3 backdrop/make.py meadow --mood day --look flat
    python3 backdrop/make.py all --mood sunset --look paper
"""
import argparse
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent / "things")]

from PIL import Image  # noqa: E402

import looks  # noqa: E402
import scenes  # noqa: E402
import sky  # noqa: E402  (the moods and skies of things/: numpy and pillow only)
from draw import H, W, rgb  # noqa: E402


def make(scene, mood="day", look="flat", seed=1):
    """([(name, scroll speed, picture)], whole picture)."""
    air_of = sky.MOODS[mood]
    above, below = air_of["sky"]
    ground = rgb(air_of["ground"]) if "ground" in air_of else None
    back = sky.behind((W, H), mood, above, below, "#7a9ab0", seed, hills=False)
    layers = [("sky", 0.0, back)]
    for i, (name, speed, picture) in enumerate(scenes.build(scene, ground, rgb(below), seed)):
        if mood != "day":
            picture = sky.tinted(picture, mood)
        layers.append((name, speed, looks.apply(picture, look, seed * 10 + i)))
    if mood in ("snow", "night", "dream", "sunset"):
        front = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        layers.append(("front", 1.3, sky.before(front, mood, seed)))
    if look == "pixel":
        layers[0] = ("sky", 0.0, looks.apply(layers[0][2], look, seed))
    whole = Image.new("RGBA", (W, H))
    for _, _, picture in layers:
        whole.alpha_composite(picture)
    return layers, whole.convert("RGB")


def save(scene, mood, look, seed, out):
    layers, whole = make(scene, mood, look, seed)
    stem = f"{scene}-{look}-{mood}"
    listed = []
    for name, speed, picture in layers:
        picture.save(out / f"{stem}-{name}.png")
        listed.append({"file": f"{stem}-{name}.png", "scroll": speed})
    whole.save(out / f"{stem}.png")
    (out / f"{stem}.json").write_text(json.dumps({"size": [W, H], "repeats": "sideways", "layers": listed}, indent=1) + "\n", encoding="utf8")
    return stem


def main(argv=None):
    ask = argparse.ArgumentParser(description="Draw a 2D background in layers.")
    ask.add_argument("scene", choices=[*scenes.SCENES, "all"])
    ask.add_argument("--mood", choices=list(sky.MOODS), default="day")
    ask.add_argument("--look", choices=looks.LOOKS, default="flat")
    ask.add_argument("--seed", type=int, default=1)
    ask.add_argument("--out", default="build/backdrops")
    want = ask.parse_args(argv)
    if not 0 <= want.seed <= 99999:
        ask.error("seed is from 0 to 99999")
    out = Path(want.out)
    out.mkdir(parents=True, exist_ok=True)
    for scene in scenes.SCENES if want.scene == "all" else [want.scene]:
        print(save(scene, want.mood, want.look, want.seed, out))
    return 0


if __name__ == "__main__":
    sys.exit(main())
