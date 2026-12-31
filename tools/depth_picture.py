"""Turns the depth numbers of an outside tool (.npz or .npy) into a grey depth picture that photo/ can read.

Comet Kit has no trained model and downloads none. If a person has a depth tool of their own, this makes its result fit:
near is bright, 65,536 steps of grey. Run: python3 tools/depth_picture.py results.npz mug_depth.png
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image


def load(path):
    """The distance from the camera for each dot."""
    got = np.load(path, allow_pickle=False)  # numbers only: a file from elsewhere never gets to run anything
    if not isinstance(got, np.ndarray):
        if "depth" not in got.files:
            raise ValueError("the file has no list called depth in it")
        got = got["depth"]
    depth = np.asarray(got, float)
    while depth.ndim > 2:  # several pictures: the first one
        depth = depth[0]
    if depth.ndim != 2 or min(depth.shape) < 16:
        raise ValueError("the depth must be one picture of at least 16 by 16 dots")
    if not np.isfinite(depth).any():
        raise ValueError("there is no usable number in the depth")
    return depth


def grey(depth, near_is_big=False):
    """A picture of 16 bit grey with near bright. A few wild dots do not count."""
    known = np.isfinite(depth)
    low, high = np.percentile(depth[known], [0.5, 99.5])
    if not high > low:
        raise ValueError("the depth is the same everywhere")
    far = np.where(known, depth, low if near_is_big else high)
    share = np.clip((far - low) / (high - low), 0, 1)
    return np.round((share if near_is_big else 1 - share) * 65535).astype(np.uint16)


def main(words):
    near_is_big = "--near-is-big" in words
    words = [w for w in words if w != "--near-is-big"]
    if len(words) != 2 or Path(words[1]).suffix.lower() != ".png":
        print("python3 tools/depth_picture.py RESULTS.npz NAME_depth.png [--near-is-big]")
        return 1
    try:
        picture = grey(load(words[0]), near_is_big)
    except (OSError, ValueError) as err:
        print(f"This file cannot be used: {err}.")
        return 1
    Image.fromarray(picture).save(words[1])
    print(f"Saved {words[1]}. Pass it as depth, together with the picture it was made from.")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
