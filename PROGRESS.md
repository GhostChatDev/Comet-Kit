# Progress

## 2026-12-28: GIF export, Studio hand-off and home page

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
