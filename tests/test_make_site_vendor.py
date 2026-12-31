"""Tests for tools/make_site.py publishing vendor, cad/ and RECIPES.md into dist/site."""

from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))

import make_site  # noqa: E402


def test_site_files_include_vendor_cad_and_recipes():
    rels = {rel for rel, _ in make_site.site_files(ROOT)}
    assert "vendor/three/three.bundle.min.js" in rels
    assert "vendor/three/LICENSE" in rels
    assert "vendor/manifold/manifold.js" in rels
    assert "vendor/manifold/wasm-data.js" in rels
    assert "vendor/manifold/LICENSE" in rels
    for name in ("shapes.mjs", "build.mjs", "stl.mjs", "glb.mjs", "check.mjs"):
        assert f"cad/{name}" in rels
    assert "RECIPES.md" in rels
    assert "lowpoly/make.mjs" in rels
    assert "lowpoly/library.mjs" in rels
    assert "templates/barn/recipe.json" in rels


def test_build_site_copies_files_to_out_dir(tmp_path: Path):
    out = tmp_path / "dist" / "site"
    make_site.build_site(out)
    for rel in ("3d.html", "3d.js", "RECIPES.md", "vendor/three/LICENSE", "vendor/manifold/wasm-data.js", "cad/shapes.mjs"):
        assert (out / rel).is_file(), f"missing {rel} in {out}"
