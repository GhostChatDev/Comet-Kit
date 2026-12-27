"""Sheets drawn big, unreadable sheets, and frames whose arm sticks out."""

from __future__ import annotations

import re
import sys
from pathlib import Path

import numpy as np
import pytest
from PIL import Image

import build
from align import art_pixel_size
from carve import pad_same_size
from check_views import check_views
from kit_api import sheet_to_strip
from test_view_sheet import sheet_from
from view_sheet import load_views_from_rgb
from vox import read_vox
from voxel_rover import dune_rover, project

ROOT = Path(__file__).resolve().parent.parent
SHEETS = sorted((ROOT / "art").glob("*_views.png"))


def run(monkeypatch, *args) -> int:
    monkeypatch.setattr(sys, "argv", ["build.py", *map(str, args)])
    return build.main()


def bigger(rgb: np.ndarray, times: int) -> np.ndarray:
    return rgb.repeat(times, axis=0).repeat(times, axis=1)


@pytest.mark.parametrize("path", SHEETS, ids=lambda p: p.stem)
def test_a_sheet_drawn_8x_gives_the_same_strip_as_at_1x(path):
    art = Image.open(path).convert("RGBA")
    key = Image.new("RGBA", art.size, (255, 0, 255, 255))
    rgb = np.asarray(Image.alpha_composite(key, art).convert("RGB"))
    tall = max(v.shape[0] for v in load_views_from_rgb(rgb).values())
    small, _, none = sheet_to_strip(rgb, "a", height=tall, compute_blink=False)
    big, _, still_none = sheet_to_strip(bigger(rgb, 8), "a", height=tall, compute_blink=False)
    assert none == still_none == []
    assert big == small


def test_a_view_one_drawn_pixel_off_passes_at_1x_and_at_8x_but_3_are_refused():
    for extra, passes in ((1, True), (3, False)):
        views = project(dune_rover())
        cap = np.where(views["side"][:1] != 0, 0xC9A06A, 0).astype(np.int32)
        views["side"] = np.vstack([np.repeat(cap, extra, axis=0), views["side"]])
        for times in (1, 8):
            found = check_views(load_views_from_rgb(bigger(sheet_from(views), times)))
            assert (found == []) is passes, (extra, times, found)
        if not passes:
            assert "3 px too tall" in found[0] and "8 px on your sheet" in found[0]


def test_an_edge_off_the_drawn_grid_means_no_grid():
    view = bigger(project(dune_rover())["side"], 8)
    assert art_pixel_size({"side": view}) == 8
    assert art_pixel_size({"side": np.vstack([view, view[-3:]])}) == 1


@pytest.mark.parametrize("data", [b"", b"hello", b"\x89PNG\r\n\x1a\n" + b"\0" * 40])
def test_a_file_that_is_no_picture_is_refused_in_one_sentence(tmp_path, monkeypatch, capsys, data):
    sheet = tmp_path / "bad.png"
    sheet.write_bytes(data)
    assert run(monkeypatch, "--sheet", sheet, "--out", tmp_path / "o.png") == 1
    out = capsys.readouterr().out
    assert "sheet refused: the file" in out and "result    FAIL" in out
    assert not (tmp_path / "o.png").exists()


@pytest.mark.parametrize("height", ["0", "-5"])
def test_a_height_below_1_is_refused(monkeypatch, capsys, height):
    with pytest.raises(SystemExit) as stop:
        run(monkeypatch, "--sheet", SHEETS[0], "--height", height)
    assert stop.value.code != 0
    assert "--height must be at least 1" in capsys.readouterr().err


def test_vox_out_of_frames_with_different_heights(tmp_path, monkeypatch):
    out = tmp_path / "two.vox"
    sheets = [ROOT / "art" / f"{n}_views.png" for n in ("courier_bot_f1", "courier_bot_f2", "rover")]
    args = [a for s in sheets for a in ("--sheet", s)]
    assert run(monkeypatch, *args, "--out", tmp_path / "o.png", "--vox-out", out) == 0
    frames = read_vox(out.read_bytes())
    assert len(frames) == 3 and len({f.shape for f in frames}) == 1


def body(reach_x0: int, reach_x1: int, reach_y: int = 0) -> tuple[np.ndarray, np.ndarray]:
    """A 6 wide, 4 long, 10 tall body with arms reaching out, cut to its outline."""
    rgb = np.zeros((10, 4 + reach_y, 6 + reach_x0 + reach_x1), dtype=np.int32)
    rgb[5:7, 1:3, :] = 0x00FF00
    rgb[5:7, :, reach_x0 + 2 : reach_x0 + 4] = 0x00FF00
    rgb[:, :4, reach_x0 : reach_x0 + 6] = 0xFF0000
    return rgb != 0, rgb


def test_an_arm_that_sticks_out_never_moves_the_body():
    frames = [body(0, 0), body(0, 5), body(4, 0), body(0, 0, 3), body(5, 0), body(0, 5)]
    places = set()
    for occ, rgb in pad_same_size(frames):
        _, y, x = np.nonzero(rgb == 0xFF0000)
        assert (occ == (rgb != 0)).all()
        places.add((y.min(), y.max(), x.min(), x.max()))
    assert len(places) == 1


def test_the_browser_loads_every_file_the_site_copies():
    worker = (ROOT / "site" / "build-worker.js").read_text(encoding="utf-8")
    listed = re.findall(r'"(\w+\.py)"', worker.split("KIT_FILES")[1].split("]")[0])
    copied = re.findall(r'"(\w+\.py)"', (ROOT / "tools" / "make_site.py").read_text(encoding="utf-8"))
    assert sorted(listed) == sorted(copied)
