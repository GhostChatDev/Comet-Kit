"""Templates: the strips in art/ are their recipes, and every prompt and change is true."""

from __future__ import annotations

import io
import json
from pathlib import Path

import numpy as np
import pytest
from PIL import Image

import recipe as R

ROOT = Path(__file__).resolve().parent.parent
INDEX = json.loads((ROOT / "templates" / "index.json").read_text(encoding="utf-8"))["templates"]


def load(name: str, file: str):
    return json.loads((ROOT / "templates" / name / file).read_text(encoding="utf-8"))


@pytest.mark.parametrize("entry", INDEX, ids=lambda e: e["name"])
def test_a_template_is_what_the_index_says(entry):
    name = entry["name"]
    rec = load(name, "recipe.json")
    done, problems = R.export(rec)
    assert problems == [] and rec["size"] == entry["size"] and rec.get("states", []) == entry["states"]
    for kind, file in (("png", f"{name}_strip.png"), ("light", f"{name}_strip_light.png")):
        fresh, saved = Image.open(io.BytesIO(done[kind])), Image.open(ROOT / "art" / file)
        assert (np.asarray(fresh) == np.asarray(saved)).all(), f"art/{file} is old: run recipe.py again"
    assert json.loads((ROOT / "art" / f"{name}_strip.json").read_text(encoding="utf-8")) == done["meta"]
    assert set(entry["parts"]) == {p["name"] for p in rec["parts"] if not p.get("cut")}
    text = (ROOT / "templates" / name / "prompt.md").read_text(encoding="utf-8")
    assert entry["prompt"] in text and " x ".join(map(str, rec["size"])) in entry["prompt"]
    assert (ROOT / "templates" / entry["picture"]).is_file() and (ROOT / "templates" / entry["turning"]).is_file()
    changes = load(name, "changes.json")
    assert [c["say"] for c in changes] == entry["changes"] and all(f'"{c["say"]}"' in text for c in changes)
    for change in changes:
        new = rec
        for step in change["change"]:
            new, problems = R.change(new, step["part"], step["new"])
            assert problems == [], change["say"]
        assert new != rec
    for variant in entry["variants"]:  # a second recipe: everything of the first, plus new parts
        assert f'"{variant["say"]}"' in text
        more = json.loads((ROOT / "templates" / variant["recipe"]).read_text(encoding="utf-8"))
        assert R.check(more)[1] == [] and all(part in more["parts"] for part in rec["parts"])
        assert variant["adds"] and set(variant["adds"]) == {p["name"] for p in more["parts"]} - {p["name"] for p in rec["parts"]}


def test_one_palette_for_all():
    palette = {}
    for entry in INDEX:
        for colour, value in load(entry["name"], "recipe.json")["palette"].items():
            assert palette.setdefault(colour, value) == value, f"{colour} in {entry['name']}"


def test_the_farm_uses_things_and_states_that_exist():
    states = {e["name"]: e["states"] for e in INDEX}
    things = json.loads((ROOT / "art" / "farm.json").read_text(encoding="utf-8"))["things"]
    assert {t["thing"] for t in things} == set(states)
    assert all(t.get("state") in states[t["thing"]] or "state" not in t for t in things)
