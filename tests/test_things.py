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


def test_the_tool_for_an_ai_refuses_what_could_do_harm_or_never_end():
    chair = recipe("chair")
    for bad in ({"name": "../out"}, {"parts": [{**chair["parts"][0], "mirror": "xy" * 40}]}, {"parts": [{**chair["parts"][0], "repeat": {"count": 2, "step": "far"}}]}):
        with pytest.raises(No):
            read({**chair, **bad})


def test_the_ready_place_is_right_and_a_wrong_one_is_answered():
    from place_read import read_place
    place = json.loads((THINGS / "farm.place.json").read_text(encoding="utf8"))
    assert len(read_place(place)["things"]) == 4
    for bad, words in (({"ground": {"size": [900, 2]}}, "ground size"), ({"things": [{"thing": "../x", "at": [0, 0]}]}, "no ready thing")):
        with pytest.raises(No, match=words):
            read_place({**place, **bad})


def test_a_place_builds_with_a_level_file_and_a_picture(tmp_path):
    pytest.importorskip("bpy")
    import place
    recipe_file = tmp_path / "p.json"
    recipe_file.write_text(json.dumps({"name": "pond", "ground": {"size": [4, 4], "flat": 1}, "water": {"at": [1, 0], "radius": 0.6}, "things": [{"thing": "rock", "at": [-1, 0]}]}))
    assert place.main([str(recipe_file), "--look", "low", "--out", str(tmp_path)]) == 0
    assert (tmp_path / "pond-low.glb").read_bytes()[:4] == b"glTF" and (tmp_path / "pond-low.png").stat().st_size > 1000


def test_a_place_takes_a_mood_and_refuses_an_unknown_one():
    from place_read import MOODS, read_place
    place = json.loads((THINGS / "farm.place.json").read_text(encoding="utf8"))
    assert read_place(place)["mood"] == "day"
    assert [read_place({**place, "mood": m})["mood"] for m in MOODS] == list(MOODS)
    with pytest.raises(No, match="mood is"):
        read_place({**place, "mood": "angry"})


def test_the_sample_places_are_right():
    from place_read import read_place
    samples = sorted((THINGS / "samples").glob("*.place.json"))
    assert len(samples) == 5
    for file in samples:
        read_place(json.loads(file.read_text(encoding="utf8")))


@pytest.mark.parametrize("look", ["anime", "felt", "blocks"])
def test_a_slimmed_model_file_is_whole(tmp_path, look):
    import json
    import struct
    pytest.importorskip("bpy")
    import model
    model.run(recipe("chair"), look, str(tmp_path / "chair.glb"))
    data = (tmp_path / "chair.glb").read_bytes()
    long = struct.unpack("<I", data[12:16])[0]
    book = json.loads(data[20:20 + long])
    assert struct.unpack("<I", data[8:12])[0] == len(data)
    assert struct.unpack("<I", data[20 + long:24 + long])[0] == book["buffers"][0]["byteLength"] == len(data) - 28 - long
    for view in book["bufferViews"]:
        assert view["byteOffset"] % 4 == 0 and view["byteOffset"] + view["byteLength"] <= book["buffers"][0]["byteLength"]
    for part in (p for m in book["meshes"] for p in m["primitives"]):
        textured = "baseColorTexture" in book["materials"][part["material"]]["pbrMetallicRoughness"]
        assert ("TEXCOORD_0" in part["attributes"]) == textured
        points = book["accessors"][part["attributes"]["POSITION"]]["count"]
        numbers = book["accessors"][part["indices"]]
        view = book["bufferViews"][numbers["bufferView"]]
        start = 28 + long + view["byteOffset"]
        code = {5123: "H", 5125: "I"}[numbers["componentType"]]
        assert max(struct.unpack(f"<{numbers['count']}{code}", data[start:start + view["byteLength"]])) < points
