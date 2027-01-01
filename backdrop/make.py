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

import numpy as np  # noqa: E402
from PIL import Image, ImageFilter  # noqa: E402

import looks  # noqa: E402
import particles  # noqa: E402
import scenes  # noqa: E402
import sky  # noqa: E402  (the moods and skies of things/: numpy and pillow only)
import wonders  # noqa: E402
import worlds  # noqa: E402
from draw import H, W, rgb  # noqa: E402


def lit(picture, mood):
    """At dusk and at night the windows shine round themselves."""
    if mood not in ("night", "sunset"):
        return picture
    a = np.asarray(picture)
    window = (a[..., 0] > 232) & (a[..., 1] > 180) & (a[..., 2] < 150) & (a[..., 3] > 200)
    halo = Image.fromarray((window * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(11))
    light = Image.new("RGBA", picture.size, (255, 206, 110, 0))
    light.putalpha(halo.point(lambda v: min(255, int(v * (2.4 if mood == "night" else 1.2)))))
    out = picture.copy()
    out.alpha_composite(light)
    return out


def make(scene, mood="day", look="flat", seed=1):
    """([(name, scroll speed, picture)], whole picture)."""
    air_of = sky.MOODS[mood]
    above, below = air_of["sky"]
    ground = rgb(air_of["ground"]) if "ground" in air_of else None
    if scene in ("underwater", "space"):
        back = worlds.behind(scene, mood, seed)
    else:
        back = sky.behind((W, H), mood, above, below, "#7a9ab0", seed, hills=False)
        if mood == "night":
            back.alpha_composite(wonders.northern_lights(seed) if scene in ("mountains", "forest", "meadow", "snow") else wonders.falling_star(seed))
        if scene == "meadow" and mood == "day":
            back.alpha_composite(wonders.rainbow(seed))
    if scene in ("underwater", "space"):
        ground = None                                      # snow does not lie there
    layers = [("sky", 0.0, back)]
    for i, (name, speed, picture) in enumerate(scenes.build(scene, ground, rgb(below), seed, mood)):
        if mood != "day":
            picture = sky.tinted(picture, mood)
            if mood == "night":                           # a flat picture needs a little more light than a model does
                a = np.array(picture)
                a[..., :3] = np.minimum(255, a[..., :3] * np.array([1.48, 1.36, 1.1])).astype(np.uint8)          # and less blue
                picture = Image.fromarray(a, "RGBA")
            picture = lit(picture, mood)
        layers.append((name, speed, looks.apply(picture, look, seed * 10 + i)))
    flying = particles.draw(particles.kind_of(scene, mood), seed)
    if look == "pixel":
        flying = looks.apply(flying, look, seed + 90)
    layers.append(("front", 1.7, flying))
    if look == "pixel":
        layers[0] = ("sky", 0.0, looks.apply(layers[0][2], look, seed))
    whole = Image.new("RGBA", (W, H))
    for _, _, picture in layers:
        whole.alpha_composite(picture)
    return layers, whole.convert("RGB")


def save(scene, mood, look, seed, out, moving=False):
    layers, whole = make(scene, mood, look, seed)
    stem = f"{scene}-{look}-{mood}"
    listed = []
    for name, speed, picture in layers:
        picture.save(out / f"{stem}-{name}.png")
        listed.append({"file": f"{stem}-{name}.png", "scroll": speed})
    kind = particles.kind_of(scene, mood)
    listed[-1].update(particles=kind, drift=list(particles.KINDS[kind][0]))          # the front sheet moves by itself
    whole.save(out / f"{stem}.png")
    if moving:
        wonders.scrolling(layers, out / f"{stem}-moving.webp", particles.kind_of(scene, mood))
    (out / f"{stem}.json").write_text(json.dumps({"size": [W, H], "repeats": "sideways", "layers": listed}, indent=1) + "\n", encoding="utf8")
    return stem


def main(argv=None):
    ask = argparse.ArgumentParser(description="Draw a 2D background in layers.")
    ask.add_argument("scene", choices=[*scenes.SCENES, "all"])
    ask.add_argument("--mood", choices=list(sky.MOODS), default="day")
    ask.add_argument("--look", choices=looks.LOOKS, default="flat")
    ask.add_argument("--seed", type=int, default=1)
    ask.add_argument("--moving", action="store_true", help="also a small moving picture that shows the layers scroll")
    ask.add_argument("--out", default="build/backdrops")
    want = ask.parse_args(argv)
    if not 0 <= want.seed <= 99999:
        ask.error("seed is from 0 to 99999")
    out = Path(want.out)
    out.mkdir(parents=True, exist_ok=True)
    for scene in scenes.SCENES if want.scene == "all" else [want.scene]:
        print(save(scene, want.mood, want.look, want.seed, out, want.moving))
    return 0


if __name__ == "__main__":
    sys.exit(main())
