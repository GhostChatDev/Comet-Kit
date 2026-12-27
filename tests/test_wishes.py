"""The free templates made from words: each can be made, and says truly what made it."""

from __future__ import annotations

import json
from pathlib import Path

import pytest
from PIL import Image

import recipe as R

ROOT = Path(__file__).resolve().parent.parent
FOLDER = ROOT / "templates"
INDEX = json.loads((FOLDER / "wishes" / "index.json").read_text(encoding="utf-8"))
WISHES = (ROOT / "tools" / "wishes.txt").read_text(encoding="utf-8").strip().split("\n")


def test_fifty_templates_one_for_every_wish():
    assert [t["prompt"] for t in INDEX["templates"]] == WISHES
    names = [t["name"] for t in INDEX["templates"]]
    taken = {p.name for p in FOLDER.iterdir() if p.is_dir()}
    assert len(set(names)) == 50 and not set(names) & taken
    assert sorted(p.name for p in (FOLDER / "wishes").iterdir() if p.is_dir()) == sorted(names)


@pytest.mark.parametrize("entry", INDEX["templates"], ids=lambda e: e["name"])
def test_a_template_is_what_the_index_says(entry):
    rec = json.loads((FOLDER / entry["recipe"]).read_text(encoding="utf-8"))
    assert R.check(rec) == (rec, [])
    assert rec["name"] == entry["name"] and rec["size"] == entry["size"] and rec.get("states", []) == entry["states"]
    assert set(entry["parts"]) == {p["name"] for p in rec["parts"] if not p.get("cut")}
    with Image.open(FOLDER / entry["picture"]) as picture:
        assert picture.size[0] == picture.size[1] >= 240 and picture.getbbox() is not None
