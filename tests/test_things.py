"""Things from recipes (things/): the ten ready recipes are right, wrong ones are answered, and with Blender they build."""
import json
import sys
from pathlib import Path

import pytest

THINGS = Path(__file__).resolve().parents[1] / "things"
sys.path.insert(0, str(THINGS))

from read import LOOKS, No, read  # noqa: E402

TEN = "chair table bed lamp shelf door fence well cottage shop".split()


def recipe(name):
    return json.loads((THINGS / f"{name}.thing.json").read_text(encoding="utf8"))


@pytest.mark.parametrize("name", TEN)
def test_the_ready_recipes_are_right(name):
    thing = recipe(name)
    read(thing)
    assert thing["name"] == name and len(thing["face"]) == 4


def test_a_wrong_recipe_is_answered_in_plain_words():
    thing = recipe("chair")
    thing["parts"][0]["colour"] = "gold"
    with pytest.raises(No, match="not among the colours"):
        read(thing)
    with pytest.raises(No, match="shapes are"):
        read({"parts": [{"shape": "star"}]})
    with pytest.raises(No, match="knows no"):
        read({**recipe("chair"), "wheels": 4})


@pytest.mark.parametrize("look", [k for k in LOOKS if k != "pixel"])
def test_a_chair_builds_in_every_look(look, tmp_path):
    pytest.importorskip("bpy")
    import model
    facts = model.run(recipe("chair"), look, str(tmp_path / "chair.glb"))
    assert (tmp_path / "chair.glb").read_bytes()[:4] == b"glTF"
    assert facts["notes"] == [] and facts["triangles"] > 100


def test_saving_the_file_leaves_the_drawn_colours_for_a_picture(tmp_path):
    pytest.importorskip("bpy")
    import bpy
    import model
    model.run(recipe("chair"), "anime", str(tmp_path / "chair.glb"))
    lit = [m for m in bpy.data.materials if m.get("flat") and m.users]
    assert lit and all(m.node_tree.nodes["Principled BSDF"].inputs["Emission Color"].is_linked for m in lit)


def test_the_checks_see_what_floats_and_the_door_is_higher_than_the_hero():
    pytest.importorskip("bpy")
    import model
    box = {"shape": "box", "colour": "a", "size": [0.2, 0.2, 0.2]}
    bad = {"colours": {"a": "#888888"}, "parts": [{**box, "name": "base", "at": [0, 0, 0.1]}, {**box, "name": "cloud", "at": [0, 0, 0.6]}]}
    assert "Nothing holds up: cloud." in model.run(bad)["notes"]
    for look in ("smooth", "toy"):
        assert model.run(recipe("door"), look)["size"][2] > 1.0
