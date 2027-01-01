"""Painted pictures to pixel art: one set of colours, no mixed ones, eyes stay, no lonely dots."""
import numpy as np
import pytest
from PIL import Image

from tools.paint_to_pixel import main, neighbours, to_pixels

GREEN, RED, BLACK = (.25, .6, .35), (.8, .25, .15), (.05, .05, .08)


def figure(shift=0, size=240):
    p = np.zeros((size, size, 4))
    p[20:220, 70 + shift:170 + shift] = (*GREEN, 1)
    p[120:220, 70 + shift:170 + shift] = (*RED, 1)
    p[50:62, 95 + shift:107 + shift] = p[50:62, 133 + shift:145 + shift] = (*BLACK, 1)
    noise = np.random.default_rng(1).normal(0, .02, p.shape[:2])
    p[..., :3] = np.clip(p[..., :3] + noise[..., None], 0, 1) * p[..., 3:]
    return p


def colours(pictures):
    inside = []
    for p in pictures:
        on = p[..., 3] > 0
        rim = on & ~neighbours(on, False).all(0)
        inside.append(p[on & ~rim][:, :3].round(4))
    return np.unique(np.concatenate(inside), axis=0)


def test_one_set_of_colours_serves_all_pictures():
    assert len(colours(to_pixels([figure(), figure(12), figure(-9)], 48, 8))) <= 8


def test_height_is_what_was_asked_and_the_line_goes_round():
    out = to_pixels([figure()], 48, 8)[0]
    rows = np.where((out[..., 3] > 0).any(1))[0]
    assert rows[-1] - rows[0] + 1 in (49, 50, 51)  # 48, and the line above and below
    assert out[rows[0], :, :3][out[rows[0], :, 3] > 0].max() < .45  # dark, not the figure's light green


def test_eyes_stay():
    out = to_pixels([figure()], 48, 8)[0]
    rows = np.where((out[..., 3] > 0).any(1))[0]
    face = out[rows[0] + 5:rows[0] + 14]
    dark = (face[..., 3] > 0) & (face[..., :3].max(2) < .2)
    left, right = np.array_split(dark[:, 1:-1], 2, axis=1)
    assert left.any() and right.any()


def test_no_lonely_dot_is_left_inside():
    p = figure()
    p[160, 120, :3] = BLACK
    out = (to_pixels([p], 48, 6)[0] * 255).round().astype(int)
    names = out[..., 0] * 65536 + out[..., 1] * 256 + out[..., 2]
    names[out[..., 3] == 0] = -1
    on = out[..., 3] > 0
    inside = on & neighbours(on, False).all(0)  # the outline changes colour from dot to dot: that is its rule
    assert inside.sum() > 800
    assert not (inside & ~(neighbours(names, -2) == names).any(0)).any()


def test_files_and_wrong_input(tmp_path):
    for i in range(2):
        Image.fromarray((figure(i * 5) * 255).astype(np.uint8)).save(tmp_path / f"f{i}.png")
    main(tmp_path / "out", 48, 8, tmp_path / "f0.png", tmp_path / "f1.png")
    assert Image.open(tmp_path / "out" / "p01.png").mode == "RGBA"
    with pytest.raises(ValueError, match="bigger"):
        to_pixels([figure()], 230, 8)
    with pytest.raises(ValueError, match="empty"):
        to_pixels([np.zeros((50, 50, 4))], 20, 8)
    Image.new("RGBA", (30, 30)).save(tmp_path / "small.png")
    with pytest.raises(ValueError, match="one size"):
        main(tmp_path / "out", 48, 8, tmp_path / "f0.png", tmp_path / "small.png")
