# Pixel people: where the work stands

The owner's look: hand-finished pixel art, 192 pixels tall, 64 colours, dark outline in the figure's own colour.
Made from our own low-poly models (`site/facet/`, 37 bones), shrunk with `tools/paint_to_pixel.py`, eyes drawn dot by dot.

## Done
- `pixel/people/sprites/<name>.png` + `.json`: ten people, eight directions, stand, walk, strike (`sheet_sprite.gd`: `play_row(view, clip)`).
- `site/facet/moves-pixel.js`: run, jump, hurt, fall, cheer on the same bones.
- `site/facet/cast-modern.js` (13 people) and `cast-medieval.js` (14 people): made, not yet listed in `site/facet/cast.js`.

## Not done
- The second sheet (`<name>_more.png`: the five new moves) for all ten. `tools/sprites-draft/more.py` makes it; never seen finished.
- The other people as sprites. Sheets are not tried in Godot. Cloth and hair do not swing.
- Strike is the same swing for everyone. The bard's lute is hard to read (the draft used cream for its face in a local copy).

## The draft maker (`tools/sprites-draft/`)
Copied as it ran in a cloud scratch folder: **the paths inside are absolute and must be changed**, and the pages expect to sit
beside a built copy of the site (`python3 tools/make_site.py`, then `dist/site/`, plus `px-view.js` and `facet/`).
1. `node spr8.cjs SITE OUT name...` renders the frames (`sprites8.html`; `more.cjs` for `more8.html`).
2. `python3 sprites8.py name...` (or `more.py`) shrinks them and packs sheet and JSON. `eyes8.py` draws the eyes.
Turn these into one tool under `tools/`, one job each, with a test.
