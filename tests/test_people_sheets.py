"""The finished sheets of our 2D pixel people: every dot knows its colour and its place."""
import json
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent


def test_the_sheets_say_where_each_colour_is():
    sheets = [f for f in sorted((ROOT / "pixel/people/sprites-new").glob("*.json")) if f.name != "index.json"]
    there = [f for f in sheets if "places" in json.loads(f.read_text())["parts"][0]]
    assert there == sheets, "every sheet knows it, or a new colour spills"
    for f in there:
        taken = [n for p in json.loads(f.read_text())["parts"] for own in p["places"].values() for n in own]
        assert len(taken) == len(set(taken)), f"{f.name}: a number belongs to two"
        sheet, kind = np.asarray(Image.open(f.with_suffix(".png"))), json.loads(f.read_text())
        mine = ~np.isin(sheet, [0, *taken])
        rows = [(row["clip"] in ("strike", "action"), slice(row["y"], row["y"] + kind["cell"][1])) for row in kind["rows"]]
        # The sweep of a blade and the sparks of a job are nobody's; everywhere else only the eyes are.
        for flash, most in ((False, 0.006), (True, 0.04)):
            free = sum(mine[at].sum() for own, at in rows if own == flash) / max(1, sum((sheet[at] > 0).sum() for own, at in rows if own == flash))
            assert free < most, f"{f.name}: {free:.1%} of the dots are nobody's"
