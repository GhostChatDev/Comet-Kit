"""What recipe.py answers for the shared cases in tests/same_answers.json, as JSON on stdout.

tests/same_answers.test.mjs runs this once and holds the web page's and the AI tools'
answers against it:  python3 tests/same_answers.py
"""

from __future__ import annotations

import base64
import io
import json
import re
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

import recipe as R  # noqa: E402


def shared_cases() -> dict:
    """The cases of the file, plus the guide's example and every template recipe as voxel cases."""
    cases = json.loads((ROOT / "tests" / "same_answers.json").read_text(encoding="utf-8"))
    guide = (ROOT / "RECIPES.md").read_text(encoding="utf-8")
    cases["voxels"]["the example in RECIPES.md"] = json.loads(re.search(r"```json\n(.*?)```", guide, re.S)[1])
    for path in sorted((ROOT / "templates").glob("*/recipe*.json")):
        cases["voxels"][f"templates/{path.parent.name}/{path.name}"] = json.loads(path.read_text(encoding="utf-8"))
    return cases


def _text(raw: bytes) -> str:
    return base64.b64encode(raw).decode("ascii")


def _pixels(png: bytes) -> str:
    return _text(Image.open(io.BytesIO(png)).convert("RGBA").tobytes())


def answers() -> dict:
    cases = shared_cases()
    out: dict = {"voxels": {}, "verdicts": {}, "changes": {}}
    for name, rec in cases["voxels"].items():
        made, problems = R.make(rec)
        assert made is not None, (name, problems)
        done, problems = R.export(rec)
        assert done is not None, (name, problems)
        out["voxels"][name] = {
            "recipe": rec, "clips": made.clips, "states": made.states, "meta": done["meta"],
            "frames": [_text(frame.astype("<i4").tobytes()) for frame in made.frames],
            "strip": _pixels(done["png"]), "light": _pixels(done["light"]),
        }
    for group in ("good", "bad", "build"):
        for name, rec in cases[group].items():
            out["verdicts"][f"{group}: {name}"] = {"recipe": rec, "group": group, "problems": R.check(rec)[1]}
    for name, (rec, part, new) in cases["changes"].items():
        changed, problems = R.change(rec, part, new)
        out["changes"][name] = {"args": [rec, part, new], "recipe": changed, "problems": problems}
    return out


if __name__ == "__main__":
    json.dump(answers(), sys.stdout)
