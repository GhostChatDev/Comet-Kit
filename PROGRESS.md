# Progress

## Plan steps

- [x] Step 1. The GIF works (#44, merged 2026-12-28)
- [ ] Step 2. Safe ground (PR #45, in review; tick after merge)

## 2026-12-28: Step 2 Safe ground (PR #45)

- One command `python3 tools/check_all.py` runs the checks and ends with one
  green or red line plus what was NOT run and why. Local run: GREEN, 13 groups,
  447 pytest tests, browser page check PASS.
- `tests/golden.json` holds the SHA-256 of 64 3D recipes (14 farm + 50 wishes) and
  32 sounds/songs. Changing one maker number (softLimit 0.85 -> 0.86) turned the
  check red (exit 1) and named each changed sound.
- `tools/safe_makers.mjs` sends 300 broken recipes per maker (8 makers) that must
  be refused before heavy work: all gave one sentence in <=241 ms, and one good
  recipe per maker still works.
- `tests/limits.json` holds seconds, max file bytes, max page bytes and strange-input
  count, checked by `tests/test_safe_ground.py`.
- Marks: works 9/10, looks right 8/10 (no new page), stable 9/10, simple 9/10.
- Weak / next: `godot picture.gd` was not run locally (no `xvfb-run`); CI covers it.
  The 300 strange inputs prove refusal and speed, not random valid-mesh hangs.
  Next: step 3 Music that fits the game (tick step 2 here after #45 merges).

## 2026-12-28: GIF export, Studio hand-off and home page (step 1, #44)

- Fixed GIF LZW code-size timing and added one weighted palette for every frame.
- Pillow checks 4, 16, 60, 120, 200 and 256 colours, all 14 templates, exact pixels,
  looping, timing, background and deterministic bytes. Focused result: 9 passed.
- Merged the four-step Studio hand-off with one Save as GIF button.
- Home page has six product cards, a wide Farm card, lazy template GIFs and the
  real server tool count (14), checked by a test.
- The wide hero is filled with the template's green background. Sounds has a code-drawn wave.
- Marks: works 9/10, looks right 8/10, stable 9/10, simple 8/10.
  Final browser pictures and the full GitHub checks still decide the finished score.

## Ideas

- An Effects page with its own home-page card.
- A seventh effect kind, "notes": music notes that burst on a beat of the beat list.
  Wait for step 3's beat list before building either one.
