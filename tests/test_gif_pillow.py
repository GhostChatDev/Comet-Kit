"""Open our GIFs with Pillow, never our own reader, and compare every pixel."""
from pathlib import Path
import json
import subprocess

import numpy as np
import pytest
from PIL import Image, ImageSequence

ROOT = Path(__file__).resolve().parent.parent


@pytest.fixture(scope="session")
def gifs(tmp_path_factory):
    folder = tmp_path_factory.mktemp("gif-pillow")
    subprocess.run(["node", "tests/gif_fixture.mjs", str(folder)], cwd=ROOT, check=True)
    return folder


@pytest.mark.parametrize("count", [4, 16, 60, 120, 200, 256])
def test_pillow_reads_every_pixel(gifs, count):
    with Image.open(gifs / f"colours-{count}.gif") as image:
        frames = [frame.convert("RGB") for frame in ImageSequence.Iterator(image)]
        assert image.info["loop"] == 0
    assert len(frames) == 3
    for number, frame in enumerate(frames):
        expected = np.frombuffer((gifs / f"colours-{count}-frame-{number}.rgb").read_bytes(), dtype=np.uint8)
        expected = expected.reshape(96, 128, 4)[:, :, :3]
        np.testing.assert_array_equal(np.asarray(frame), expected)


def test_transparent_pixel_with_256_solid_colours(gifs):
    with Image.open(gifs / "transparent-256.gif") as image:
        assert image.info["transparency"] == 255
        pixels = np.asarray(image.convert("RGBA"))
    assert pixels[15, 15, 3] == 0
    assert np.all(pixels.reshape(-1, 4)[:-1, 3] == 255)


def test_background_outside_frames_does_not_consume_a_source_colour(gifs):
    with Image.open(gifs / "background-outside.gif") as image:
        pixels = np.asarray(image.convert("RGB")).reshape(-1, 3)
    expected = np.frombuffer((gifs / "background-outside.rgb").read_bytes(), dtype=np.uint8).reshape(-1, 4)
    np.testing.assert_array_equal(pixels, expected[:, :3])
    assert not np.any(np.all(pixels == [134, 171, 92], axis=1))


def test_all_fourteen_templates(gifs):
    report = json.loads((gifs / "report.json").read_text())
    assert len(report) == 14
    for item in report:
        path = gifs / f"{item['name']}.gif"
        assert path.stat().st_size < 3_000_000
        assert item["bytes"] == path.stat().st_size
        with Image.open(path) as image:
            assert image.size == (480, 480)
            assert image.n_frames == 24
            assert image.info["loop"] == 0
            assert image.info["duration"] == 80
            previous_background = None
            for frame in ImageSequence.Iterator(image):
                rgb = np.asarray(frame.convert("RGB"))
                background = rgb[:24, :, :]
                assert np.all(background == item["background"]), item["name"]
                if previous_background is not None:
                    np.testing.assert_array_equal(background, previous_background)
                previous_background = background.copy()
