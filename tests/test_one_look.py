"""Every web page shares one stylesheet, shows the comet and uses the new name."""

from __future__ import annotations

from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
PAGES = [ROOT / "index.html", *sorted((ROOT / "site").glob("*.html")), *sorted((ROOT / "audio").glob("*.html"))]


@pytest.mark.parametrize("page", PAGES, ids=lambda p: p.relative_to(ROOT).as_posix())
def test_a_page_has_the_one_look_and_the_new_name(page):
    text = page.read_text(encoding="utf-8")
    assert 'comet.css">' in text and "assets/comet-kit.svg" in text
    assert "ghost-budget-sprite-kit" not in text and "Ghost Budget" not in text
    if page.parent.name != "audio":  # the sound pages also open straight from the repo folder
        assert "--bg:" not in text, "colours belong in site/comet.css"
