"""The sprite maker without its browser: facts drawn by hand -> dots, a face, and a sheet."""
import json

import numpy as np
import pytest
from PIL import Image

from tools.sprites import dots, face, make
from tools.sprites.make import PEOPLE, ROOT, few, pack, parts

K, W, H = 4, 90, 110
COLOURS = [("cloth", (150, 60, 50)), ("skin", (228, 164, 122)), ("gold", (220, 170, 70))]


def facts():
    return {"w": W, "h": H, "fine": K, "ground": 100, "metres": 6, "colours": [{"name": n, "rgb": list(c)} for n, c in COLOURS],
            "palette": {"skin": [228, 164, 122], "hair": [90, 50, 30], "lip": [180, 90, 80]}}


def stage(path, noise=0.0):
    """A body with a head and a belt; light falls from the left."""
    a = np.zeros((H * K, W * K * 2, 4), np.uint8)
    light = np.linspace(250, 60, 60 * K) + np.random.default_rng(2).normal(0, noise, (H * K, 60 * K))
    for (y0, y1, x0, x1), colour, depth in [((40, 100, 15, 75), 1, 120), ((8, 40, 28, 62), 2, 118), ((66, 70, 15, 75), 3, 119)]:
        box = np.s_[y0 * K:y1 * K, x0 * K:x1 * K]
        a[..., 0][box], a[..., 2][box], a[..., 3][box] = colour, 230, 255
        a[..., 1][box] = np.clip(light[y0 * K:y1 * K, (x0 - 15) * K:(x1 - 15) * K], 0, 255)
        side = np.s_[y0 * K:y1 * K, (x0 + W) * K:(x1 + W) * K]
        a[..., 0][side], a[..., 2][side], a[..., 3][side] = depth, 1, 255
    Image.fromarray(a).save(path)
    return path


@pytest.fixture
def drawn(tmp_path):
    f = facts()
    tones = dots.ramps([(c["name"], c["rgb"]) for c in f["colours"]])
    return f, tones, *dots.draw(stage(tmp_path / "a.png", 12), f, tones)


def test_every_dot_is_a_tone_of_its_own_colour(drawn):
    _, tones, a, what, _ = drawn
    for i in range(len(COLOURS)):
        mine = {tuple(c) for c in a[what == i][:, :3]}
        assert mine <= {tuple(c) for c in (tones[i] * 255).round().astype(np.uint8)}
    assert set(np.unique(a[..., 3])) == {0, 255}


def test_shade_runs_from_light_to_dark_and_does_not_speckle(drawn):
    _, _, a, _, _ = drawn
    row = a[85, 17:73, :3].astype(int).sum(1)
    assert row[:8].mean() > row[-8:].mean() + 60
    assert (np.diff(row) != 0).sum() <= 7  # a few clean steps, though the light was noisy


def test_a_thin_belt_stays_whole(drawn):
    _, _, _, what, _ = drawn
    assert (what[67:69, 16:74] == 2).all()


def test_a_line_goes_all_round(drawn):
    _, _, a, what, _ = drawn
    on = what >= 0
    rim = ~on & dots.neighbours(on, False).any(0)
    assert (a[rim][:, 3] == 255).all() and a[rim][:, :3].max() < 120


def look(yaw):
    p = lambda x, y: [x, y, 118 / 255]
    return {"yaw": yaw, "up": 1, "ahead": [0, 0, 1], "eyes": [p(50.4, 22.4), p(39.6, 21.6)], "brow": p(45, 17), "nose": p(45, 27), "mouth": p(45, 33)}


def test_eyes_are_level_and_only_seen_from_the_front(drawn):
    f, tones, a, what, depth = drawn
    seen = face.put(a, what, depth, look(0), "idle", f, tones, {})
    white = np.argwhere((seen[..., :3] == face.WHITE).all(2))
    left, right = white[white[:, 1] < 45], white[white[:, 1] > 45]
    assert len(left) == len(right) > 2 and set(left[:, 0]) == set(right[:, 0])
    assert (face.put(a, what, depth, look(180), "idle", f, tones, {}) == a).all()


def test_few_colours_and_the_same_every_time():
    many = [(f"c{i}", tuple(np.random.default_rng(i).integers(30, 230, 3))) for i in range(12)]
    tones = dots.ramps(many)
    assert len(np.unique(tones.reshape(-1, 3), axis=0)) <= 54 and (tones == dots.ramps(many)).all()


def test_feet_stay_on_one_spot():
    cells = {(0, i): np.zeros((H, W, 4), np.uint8) for i in range(2)}
    cells[0, 0][20:100, 40:50] = cells[0, 1][30:100, 30:52] = 255
    picture, meta = pack(cells, [{"view": "down", "clip": "walk", "frames": 2, "ticks": [40, 20], "hit": 0}], 100, W // 2)
    (w, h), (px, py) = meta["cell"], meta["pivot"]
    assert picture.size == (w * 2, h) and px == w // 2
    assert (meta["rows"][0]["fps"], meta["rows"][0]["ticks"], meta["rows"][0]["hit"]) == (2, [40, 20], 0) and "stride" not in meta["rows"][0]
    for i in range(2):
        assert picture.crop((i * w, 0, (i + 1) * w, h)).getbbox()[3] == py


def test_everyone_listed_has_a_model():
    for name, who in PEOPLE.items():
        group, key = who["model"].split("/")
        text = (ROOT / "site/facet" / ("cast.js" if group == "heroes" else f"cast-{group}.js")).read_text()
        assert f'"{key}"' in text, name
        assert json.dumps(who)


def test_fewer_bytes_same_dots(tmp_path):
    a = np.zeros((6, 8, 4), np.uint8); a[1:4, 2:6] = (200, 30, 40, 255); a[4, 3] = (0, 0, 0, 255)
    small, how = few(Image.fromarray(a))
    small.save(tmp_path / "p.png", **how)
    assert small.mode == "P" and (np.asarray(Image.open(tmp_path / "p.png").convert("RGBA")) * (a[..., 3:] > 0) == a).all()
    assert (np.asarray(Image.open(tmp_path / "p.png").convert("RGBA"))[..., 3] == a[..., 3]).all()


def test_parts_name_the_tones_that_are_drawn():
    found = parts({"colours": [{"name": n, "rgb": list(c)} for n, c in COLOURS]})
    assert [p["name"] for p in found] == [n for n, _ in COLOURS] and all(p["colour"] in p["tones"] for p in found)


def test_a_seam_goes_and_an_edge_stays():
    line, empty = np.zeros((30, 30), bool), np.zeros((30, 30), bool)
    line[5, 5:9] = line[15, 3:20] = line[25, 27:30] = True; empty[:, 29] = True
    kept = dots.seams(line, empty)
    assert not kept[5].any() and kept[15].sum() == 17 and kept[25].sum() == 3


def test_a_smear_is_wide_at_the_blade_lies_behind_what_is_nearer_and_is_left_out_edge_on():
    from tools.sprites import smear
    turn = np.linspace(-1.2, 0, 15)
    arc = lambda r: np.stack([60 + r * np.cos(turn), 70 + r * np.sin(turn), np.full(15, .5)], 1)
    sweep = [[a.tolist(), b.tolist()] for a, b in zip(arc(50), arc(20))]
    empty, depth = np.zeros((120, 120, 4), np.uint8), np.full((120, 120), 99.)
    drawn = smear.put(empty, depth, sweep)[..., 3] > 0
    assert drawn[62:70].sum(1).mean() > 2 * max(drawn[24:32].sum(1).mean(), 1)
    body = empty.copy(); body[40:80, 80:120] = (10, 20, 30, 255)
    assert (smear.put(body, np.where(body[..., 3] > 0, .2, 99.), sweep)[40:80, 80:120] == body[40:80, 80:120]).all()
    thin = [[a.tolist(), (a + [.3, 0, 0]).tolist()] for a in arc(50)]
    assert (smear.put(empty, depth, thin) == empty).all()


def test_no_crumbs_of_shade():
    step, what = np.full((20, 20), 3), np.zeros((20, 20), int)
    step[5:7, 5:7] = 1; step[10:16, 10:16] = 2
    got = dots.calm(step, what, np.zeros((20, 20), bool))
    assert (got[5:7, 5:7] == 3).all() and (got[10:16, 10:16] == 2).all()


def test_a_blow_has_the_colour_of_its_hero_and_bursts_at_the_tip_when_it_lands():
    from tools.sprites import smear
    empty, depth = np.zeros((120, 160, 4), np.uint8), np.full((120, 160), 99.)
    sweep = [[[x, 60, .5], [x - 20, 60, .5]] for x in np.linspace(30, 110, 15).tolist()]
    blue = [60, 120, 255]
    flies = smear.put(empty, depth, sweep, colour=blue, straight=True)
    lands = smear.put(empty, depth, sweep, lands=True, colour=blue, straight=True)
    for picture in (flies, lands):
        seen = picture[picture[..., 3] > 0].astype(int)
        assert len(seen) > 40 and (seen[:, 2] >= seen[:, 0]).all() and len(np.unique(seen, axis=0)) <= 3
    assert (flies[55:66, 112:, 3] == 0).all() and (lands[55:66, 112:120, 3] > 0).any()
    wall = np.full((120, 160), .1)  # a body that stands nearer hides it all
    body = np.full((120, 160, 4), 255, np.uint8)
    assert (smear.put(body, wall, sweep, lands=True, colour=blue, straight=True) == body).all()


def test_everyone_has_a_comet_colour():
    assert all(len(p["comet"]) == 3 and max(p["comet"]) > 200 for p in PEOPLE.values())


def test_every_dot_knows_whose_it_is_and_the_picture_stays_the_same():
    what, spot = np.full((6, 8), -1), np.zeros((6, 8), int)
    what[1:5, 1:4], spot[1:5, 1:4] = 0, 1          # the same leather on the body ...
    what[1:5, 4:7], spot[1:5, 4:7] = 0, 4          # ... and on the feet
    own = dots.owners(what, spot, 9)
    assert (own[1:5, 1:4] == 1).all() and (own[1:5, 4:7] == 4).all() and own[0, 2] == 1 and own[5, 5] == 4 and own[0, 0] == -1
    picture = np.zeros((6, 8, 4), np.uint8)
    picture[own >= 0] = (90, 60, 40, 255)
    code = np.zeros((6, 8, 4), np.uint8)
    code[..., 0], code[..., 1] = (own + 1) >> 8, (own + 1) & 255
    small, how, owner = make.numbered(Image.fromarray(picture), code)
    assert (np.asarray(small.convert("RGBA"))[own >= 0][:, :3] == (90, 60, 40)).all() and how == {"transparency": 0}
    assert sorted(set(owner[np.asarray(small)[own >= 0]])) == [1, 4], "one colour, two owners, two numbers"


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
