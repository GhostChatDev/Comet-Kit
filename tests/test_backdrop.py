"""2D backgrounds (backdrop/): every scene draws, the layers repeat sideways, the same seed gives the same picture."""
import json
import sys
from pathlib import Path

import numpy as np
import pytest
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / "backdrop"), str(ROOT / "things")]

import looks  # noqa: E402
import make  # noqa: E402
import marks  # noqa: E402
import scenes  # noqa: E402
import things2d  # noqa: E402
from draw import Layer, ridge  # noqa: E402


@pytest.mark.parametrize("scene", list(scenes.SCENES))
def test_a_scene_has_its_layers_from_far_to_near(scene):
    layers, whole = make.make(scene)
    assert [name for name, _, _ in layers] == ["sky", "veryfar", "far", "middle", "near", "grass", "front"]
    assert [speed for _, speed, _ in layers] == sorted(speed for _, speed, _ in layers)
    assert whole.size == (1920, 1080) and all(p.size == (1920, 1080) for _, _, p in layers)


@pytest.mark.parametrize("what", "tree pine palm cactus bush flowers rock house tower boat windmill castle lighthouse pyramid clocktower bigtree tuft balloon fence lamppost path snowpine snowman igloo coral seaweed wreck crystal crater rocket dome".split())
def test_a_drawing_across_the_edge_is_the_same_as_one_in_the_middle(what):
    import worlds
    draw_it = getattr(things2d, what, None) or getattr(marks, what, None) or getattr(worlds, what)
    pictures = []
    for x in (960.0, 0.0):
        layer, colour = Layer(), (80, 150, 80)
        dice = np.random.default_rng(3)
        if what in ("balloon", "lamppost"):
            draw_it(layer, x, 800.0, 1.4, dice)
        elif what == "fence":
            draw_it(layer, x, 800.0, 1.4, lambda at: 800 + 0 * at, dice)
        elif what == "path":
            draw_it(layer, x, 700.0, 1000.0, colour)
        else:
            draw_it(layer, x, 800.0, 1.4, colour, dice)
        layer.glow(x, 800.0, 60, 10, (0, 0, 0), 90, 4)
        pictures.append(np.asarray(layer.done()))
    assert np.array_equal(np.roll(pictures[0], -960, axis=1), pictures[1])


@pytest.mark.parametrize("scene", list(scenes.SCENES))
def test_the_skylines_meet_themselves(scene):
    for sharp in (False, True):
        height = ridge(np.random.default_rng(len(scene)), 700, 90, (2, 5), sharp)
        assert height(0) == pytest.approx(height(1920), abs=0.01)


@pytest.mark.parametrize("look", looks.LOOKS)
def test_a_look_leaves_no_seam(look):
    plain = Image.new("RGBA", (1920, 1080), (120, 160, 110, 255))
    a = np.asarray(looks.apply(plain, look, 5), np.float32)
    steps = np.abs(np.diff(a, axis=1)).mean(axis=(0, 2))
    assert np.abs(a[:, 0] - a[:, -1]).mean() <= np.percentile(steps, 99.5) + 0.5


def test_the_same_seed_gives_the_same_picture_and_another_does_not():
    one, two, other = (np.asarray(make.make("forest", seed=s)[1]) for s in (4, 4, 5))
    assert np.array_equal(one, two) and not np.array_equal(one, other)


def test_the_saved_files_are_listed_in_the_json(tmp_path):
    assert make.main(["seaside", "--mood", "night", "--look", "pixel", "--out", str(tmp_path)]) == 0
    plan = json.loads((tmp_path / "seaside-pixel-night.json").read_text(encoding="utf8"))
    assert [(tmp_path / layer["file"]).is_file() for layer in plan["layers"]] == [True] * 7


def test_northern_lights_meet_themselves_at_the_edges():
    import wonders
    a = np.asarray(wonders.northern_lights(3), np.int16)
    steps = np.abs(np.diff(a, axis=1)).mean(axis=(0, 2))
    assert np.abs(a[:, 0] - a[:, -1]).mean() <= np.percentile(steps, 99.5) + 0.5


def test_the_moving_picture_moves_and_comes_back(tmp_path):
    import make
    from PIL import Image
    make.save("meadow", "day", "flat", 1, tmp_path, moving=True)
    film = Image.open(tmp_path / "meadow-flat-day-moving.webp")
    assert film.size == (640, 360) and film.n_frames > 20
    first = np.asarray(film.convert("RGB"), np.int16)
    film.seek(film.n_frames // 4)
    assert np.abs(np.asarray(film.convert("RGB"), np.int16) - first).mean() > 3


@pytest.mark.parametrize("kind", list(__import__("particles").KINDS))
def test_a_particle_across_a_corner_is_the_same_as_one_in_the_middle(kind):
    import particles
    from PIL import Image
    pictures = []
    for x, y in ((960.0, 540.0), (0.0, 0.0)):
        sheet = Image.new("RGBA", (1920, 1080), (255, 255, 255, 0))
        particles.stamp(sheet, kind, x, y, 1.2, 0.7, 1)
        pictures.append(np.asarray(sheet))
    assert pictures[0][..., 3].any()
    assert np.array_equal(np.roll(pictures[0], (-540, -960), axis=(0, 1)), pictures[1])


def test_the_particles_say_what_they_are_and_how_they_drift(tmp_path):
    import json
    import make
    make.save("underwater", "day", "flat", 1, tmp_path)
    front = json.loads((tmp_path / "underwater-flat-day.json").read_text())["layers"][-1]
    assert front["particles"] == "bubbles" and front["drift"][1] < 0          # bubbles rise


def test_the_web_page_has_every_scene_by_its_name_and_all_its_files():
    import json
    import web_page
    folder = Path(__file__).resolve().parents[1] / "site" / "backgrounds"
    listed = json.loads((folder / "list.json").read_text())
    assert [(item["scene"], item["name"]) for item in listed] == list(web_page.NAMES.items())
    assert set(web_page.NAMES) == set(scenes.SCENES)
    for item in listed:
        assert (folder / f"{item['scene']}.zip").is_file() and (folder / f"{item['scene']}-small.webp").is_file()
        assert all((folder / layer["file"]).is_file() for layer in item["layers"])
