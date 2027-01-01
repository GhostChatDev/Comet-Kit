#!/usr/bin/env python3
"""Writes the pictures of site/backgrounds.html: for every scene the layers at half size (the page
moves them), a small still and a ZIP for a game."""
import json
import sys
import tempfile
import zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import make  # noqa: E402
from PIL import Image  # noqa: E402

OUT = HERE.parent / "site" / "backgrounds"
NAMES = {"meadow": "Meadow", "forest": "Forest", "mountains": "Mountains", "desert": "Desert", "seaside": "Seaside",
         "town": "Town", "snow": "Snow", "underwater": "Under the sea", "space": "Space"}


ALSO = [("meadow", "sunset")]  # moods that are ready beside the day, for the small farm of the create page


def packed(work, stem, name):
    layers = json.loads((work / f"{stem}.json").read_text(encoding="utf8"))["layers"]
    with zipfile.ZipFile(OUT / f"{name}.zip", "w", zipfile.ZIP_DEFLATED) as pack:
        for file in [f"{stem}.json"] + [layer["file"] for layer in layers]:
            pack.write(work / file, file)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    listed = []
    for scene, name in NAMES.items():
        with tempfile.TemporaryDirectory() as folder:
            work = Path(folder)
            stem = make.save(scene, "day", "flat", 1, work)
            layers = json.loads((work / f"{stem}.json").read_text(encoding="utf8"))["layers"]
            for layer in layers:
                part = layer["file"][len(stem) + 1:-4]
                Image.open(work / layer["file"]).resize((960, 540), Image.LANCZOS).save(OUT / f"{scene}-{part}.webp", quality=80)
            Image.open(work / f"{stem}.png").resize((320, 180), Image.LANCZOS).save(OUT / f"{scene}-small.webp", quality=82)
            packed(work, stem, scene)
        drawn = [{"file": f"{scene}-{layer['file'][len(stem) + 1:-4]}.webp", "scroll": layer["scroll"], "drift": layer.get("drift", [0, 0])} for layer in layers]
        listed.append({"scene": scene, "name": name, "layers": drawn})
        print(scene)
    for scene, mood in ALSO:
        with tempfile.TemporaryDirectory() as folder:
            packed(Path(folder), make.save(scene, mood, "flat", 1, Path(folder)), f"{scene}-{mood}")
    (OUT / "list.json").write_text(json.dumps(listed) + "\n", encoding="utf8")
    return 0


if __name__ == "__main__":
    sys.exit(main())
