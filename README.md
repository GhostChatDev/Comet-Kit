# Comet Kit

Turn four flat views of a small voxel model into a sprite stack: a strip of thin slices that a
game spins so a 2D drawing reads as a 3D solid.

Built from scratch. Ideas were learned from published sprite-stacking technique; the model, the
carver, the strip format and the renderer here are our own code, and this repository has no
upstream — nothing was forked.

![A small farm that turns](docs/farm.gif)

Every thing here is a recipe in `templates/`. The same farm runs in Godot (`farm.tscn`) and on the web
page (`site/farm.html`). At night the windows glow:

![The farm at night in Godot](docs/farm.png)

![The farm by day in Godot](docs/farm-day.png)

## Make anything: the studio

Open `site/studio.html` on the public page, say what you want, give the copied text to your AI and
paste its answer back. Collect several things and download one pack that opens as a Godot project.

| You want | Recipe guide | Page | You get |
|---|---|---|---|
| A 3D thing | `RECIPES.md` | `3d.html` | turning sprite, 4 or 8 direction sheet, STL, GLB |
| Pixel art | `pixel/GUIDE.md` | `pixel.html` | items, tiles, walking characters: PNG and JSON |
| A machine part | `mech/GUIDE.md` | `parts.html` | STEP, STL, GLB in millimetres, size and weight |
| A sound or song | on the sound page | `audio/index.html` | WAV, including chiptune |

The same makers are tools for an AI on your computer: see `MCP.md`.

**What it can't do yet:** faces, animals and other soft forms come out simple. STEP files have flat
faces where a part is round.

**Measured once (2026-12-27, one AI model):** all 50 wishes in `tools/wishes.txt` became a thing.
With the first guide 46 passed the checker at the first try, with the improved guide 49. That says
the recipe was valid, not that it looks right: run `tools/measure_wishes.mjs` with your own AI and
judge the pictures. The better of the two tries of each wish is a free template in
`templates/wishes/`, shown in the gallery.

## Why it exists

A sprite stack is the cheapest way to get a solid object into a 2D game. No 3D engine, no
shadow map, no LOD. Fourteen slices of 11x14 pixels is enough for a roof, a hull and four wheels,
and the whole viewer is one draw loop that runs on anything from a phone to a Steam Deck.

## The idea in five lines

1. Build (or draw) the object from four directions: top, side, front, back.
2. Carve: a voxel survives only where all four views say something is there. What is left is the
   visual hull.
3. Paint each surviving voxel from the view that sees it, then shade it by height.
4. Pack the slices into one horizontal strip, ground slice first, and write the numbers beside it
   in a JSON sidecar.
5. The viewer draws one quad per slice: same rotation for all, squashed for camera pitch, lifted
   one pixel per slice.

## What is in the box

| File | What it does |
|---|---|
| `voxel_rover.py` | Our demo model: a dune rover as voxels, plus its four orthographic views |
| `carve.py` | Visual-hull carve, paint, pack the strip, and the checks that score it |
| `view_sheet.py` | Cuts one four-view sheet picture into the four views (B1) |
| `check_views.py` | Checks the four views agree before carving, one sentence per problem (B2) |
| `align.py` | Keeps animation frames on one anchor and finds how much a sheet was enlarged |
| `palette.py` | `one_palette(views, n)`: all four views share at most n colours, before carving (B3) |
| `recipe.py`, `RECIPES.md` | A thing written as a short JSON recipe of named parts, straight to a strip with no carving |
| `build.py` | Writes the strip PNG + `.json` for the rover, samples (`--sample all`), `.vox` (`--vox`, `--vox-out`), GameMaker (`--gamemaker`), or a sheet (`--sheet`); prints the measurements; runs the thin-part repair (B4) |
| `start.py` | One-command launcher: creates `.venv`, installs `requirements.txt`, builds samples + site, serves locally and opens the browser (`--check` exits after verifying HTTP 200) |
| `tools/release.py` | Builds a reproducible `dist/ghost-sprite-kit-<version>.zip` + `SHA256SUMS`, refusing missing `LICENSE` or unconfirmed art from `art/ORIGIN.md` |
| `server.py` | A small upload server: a four-view sheet in, a zip with the strip and its JSON out. Refuses files over 2 MB and pictures over 4 million pixels (B7) |
| `tests/` | pytest checks (carve, view sheets, view checks, repair, sheet build, samples, release, server, pixel limit) plus the Godot smoke scene and Node golden tests |
| `sprite_stack.gd` | The Godot 4 viewer: pure `draw_plan()` maths plus `_draw()`, and the idle shift |
| `main.gd`, `main.tscn` | A scene with a floor grid and a read-out of the strip's numbers |
| `character.gd`, `game.gd`, `game.tscn` | A walk-and-turn character made of one stack, in a small game scene (B5) |
| `test_sprite_stack.gd`, `test_game.gd` | Headless tests: slice maths and strip contract; the game scene, idle order and touch drags |
| `export_presets.cfg`, `web/shell.html` | Export presets for Linux, Windows, macOS, Android, iOS and Web (B6) |
| `art/` | The saved strips, their JSON and the view sheets (rover and generated samples) |
| `BUILD-PLAN.md` | The first plan, steps A0 to B7: what is built, with its proof |
| `ROADMAP.md` | Where the studio goes next: game-ready characters first, realistic faces and photos last |
| `completebuildplan.md` | What comes next: 12 steps, each with a check and a text to give to a coding agent |
| `REPO-DESCRIPTION.md` | The About text and topics for this repository |

## Requirements

- Python 3.12 or newer. Godot 4.4.1 or newer. CI runs 4.4.1 and 4.7.2. Exports are built with 4.7.2.
- Python packages: pinned in `requirements.txt` (`numpy`, `pillow`) and `requirements-dev.txt` (`pytest`)

## Run it

```bash
python3 start.py                                          # one-command setup, build, serve & open browser
python3 start.py --check                                  # headless check: build, serve, fetch /, exit 0
python3 tools/release.py --version 1.0.0                  # reproducible release zip + SHA256SUMS
python3 -m pip install -r requirements-dev.txt            # dev setup (numpy, pillow, pytest)
python3 build.py --scale 3                                # model -> art/
python3 build.py --sheet art/courier_bot_f1_views.png       # sample sheet -> art/courier_bot_f1_strip.*
python3 -m pytest tests -q                                # full Python test suite
godot --headless --path . --script res://test_sprite_stack.gd   # SMOKE: PASS
godot --headless --path . --script res://test_game.gd           # GAME: PASS
godot --path .                                            # open the viewer
godot --path . res://game.tscn                            # open the walk-and-turn scene
python3 server.py                                         # upload page at http://127.0.0.1:8000
```

Controls in the viewer: **drag, left/right arrows or the gamepad stick** turn the stack;
**space** starts and stops the auto-spin. Keyboard, controller and touch all work from the
first build. A finger drag turns the stack once (Godot also sends a mouse copy of a touch
drag; the viewer ignores that copy).

In the game scene the character stands idle when nothing is pressed: for each of 3 idle frames
the body is squeezed by one more slice, then it comes back. The feet slice stays at the bottom,
the top slice stays on top, and the order never wraps, so the feet never show above the head.

## Last build's numbers

Run from a clean unzip of this folder — Python 3.12 with numpy 2.5.5 and pillow 13.0.0, Godot
`v4.7.2.stable.official`:

```
model     11x14x16, 804 solid voxels
carved    843 voxels, missing 0, invented 39
strip     16 slices of 11x14 = 176x14
checks    thin 6, key pixels 0, hollow 0, side pixels lost 0 of 135
repair    refused 6 thin voxels: no neighbour supported by all four views
result    PASS
```

- `missing 0` — the four views dropped nothing the model had. This must never change. Anything
  else is a real bug in the carve.
- `invented 39` — the hull filled in voxels the model never had. This is honest, not a bug: four
  look directions cannot tell some shapes apart.
- `thin 6` — voxels only one step wide in some direction. They blink as the stack turns.
- `key pixels 0` — nothing of the flat cut-out colour leaked into the strip.

## The strip contract

The JSON beside the PNG is the contract, never a guess:

```json
{ "name": "rover", "count": 16, "slice_w": 11, "slice_h": 14,
  "strip_w": 176, "strip_h": 14, "squash": 0.75, "spacing": 1.0 }
```

The strip is one row of slices, ground slice at the left edge, roof slice at the right. The
viewer reads the count and the sizes and refuses a strip whose width is not a whole number of
slices, so a re-export fails loudly instead of slicing mid-frame.

## Rules we keep

1. One palette, one flat key colour, and zero key-coloured pixels left in the strip.
2. Rotation about the slice centre, never a corner, or the stack wobbles as it turns.
3. No per-slice special-casing, so any strip that follows the contract draws.
4. Physics and timing in fixed steps, never tied to the frame rate.
5. Our own art, names and code only: inspired by a technique, never a copy of a game.

## Making your own sprite instead of the rover

Make a blank four-view sheet and a labelled guide overlay first:

```bash
python3 sheet_template.py --width 16 --length 20 --height 24 --scale 8 --out my_sheet.png
```

Draw the object inside the four boxes in this order on a flat key colour (magenta `#ff00ff` works):
**top, side, front, back**. Keep the guide layer (`my_sheet_guide.png`) hidden when you export.

Build the strip with the matching `--height` (without it, the default is `64`):

```bash
python3 build.py --sheet my_sheet.png --height 24
```

What a top view does: it gives one outline for all heights, which cuts the corners nicely. Without
it, the carver uses side, front and back only, so every slice has a box shape. If your top view is
off by a tiny amount (no more than 2 px or 3%), `load_views()` fits it by nearest pixels and prints
a note (also saved under `source.notes` in the JSON). Bigger mismatches are refused.

A sheet drawn at 8x is judged like the same art at 1x, as long as every edge lies on the 8 px grid.
Edges off the grid (a soft brush, a JPEG) are judged in plain sheet pixels, where 2 px is the limit.

In an animation every frame is placed where it covers frame 0 best, so an arm that sticks out in one
frame does not push the body sideways.

You can also cut a sheet directly in Python with `view_sheet.load_views()`, or build a multi-frame
strip by repeating `--sheet` and adding `--clip name=0-3 --fps 8`.

## Or write a recipe

A recipe names its parts (roof, door, wall), so one part can be changed and the rest stays as it was.
Nothing is carved, so a well keeps its hollow and its water. The format is one page: `RECIPES.md`.

```python
import recipe
new, problems = recipe.change(old, "roof", {"colour": "blue"})
strip, problems = recipe.export(new)     # {"png": bytes, "meta": the JSON beside it}
```

`python3 recipe.py my_barn.json` writes the strip and its JSON into `art/`.

### Light

Next to the strip lies `<name>_strip_light.png`, which says which way each voxel is open. The viewer
turns that with the object and lights it from the upper left of the screen, so the light stays put.
You also get a soft dark outline, a ground shadow, two layers per slice for smoother walls, and a
tint for the time of day. Strips without a light strip draw as they always did.

At night a part with `"glow": true` keeps its colour and lights the ground in front of it.

- Godot: `sprite_stack.gd` does it by itself. Set `tint = LIT.day_tint(20.0)` for the evening, and
  `shadow_z = -1` so that no shadow falls on a neighbour.
- Canvas: `drawLit(ctx, strip, light, meta, x, y, turn, scale, { tint: dayTint(20) })` from `site/lit.js`.

A scene that turns calls `newScreen()` before each screen and draws with `{ steps: 64 }`: pictures are then
made a little at a time and kept, so it stays smooth. `tests/turn_speed.cjs` measures it.

`tests/same_look.cjs` draws the same things with both and compares the pictures.

### Templates and prompts

`templates/` has 11 farm things, all with one palette and one scale: barn, house, fence, well, tree, cart,
windmill, chest, wheat, carrots and pumpkin. Each has its recipe, a picture, a turning GIF and a prompt with
ways to change it. `templates/index.json` lists them all, and `templates/PROMPT-GUIDE.md` says how to
describe a thing. Barn, house and windmill have a second recipe with new parts. The recipes were written by hand to fit the prompts: no AI turns words into recipes yet.
A fence piece joins the next one 23 voxels further, and a corner is a piece turned by 90 degrees.

## Use it in your engine

- **Godot** — Load `art/<name>_strip.png` and its `.json` with `sprite_stack.gd`. Run `godot --path .` for the viewer or `godot --path . res://game.tscn` for the walk-and-turn scene.
- **Canvas** — Include `site/stack.js` and draw each slice onto a 2D canvas using the strip PNG and JSON metadata. See `sprites.html` (`site/sprites.html` in the published site) for a minimal viewer.
- **Phaser** — Load the strip as a spritesheet or texture atlas and pass frames to `site/stack.js` (or copy the draw loop). See `site/phaser.html`.
- **GameMaker** — Run `python3 build.py --gamemaker` (optionally with `--sheet` or `--vox`) to also write `<name>_strip<count>.png` for each frame. If GameMaker does not split it by itself, use the strip import in its Image Editor and type the slice count and the slice size.
- **three.js** — Export a MagicaVoxel file with `python3 build.py --vox-out model.vox` (or build straight from one with `--vox model.vox`, no carving so missing and invented are both `0`) and load it with `VOXLoader` from `three/addons/loaders/VOXLoader.js`.

## Comet Kit: 3D, sounds, music and MCP

Open `index.html` for the Comet Kit start page (`sprites.html` is the classic sprite viewer, `site/3d.html` is the 3D maker, and `audio/templates.html` is the sound and song template gallery). To let an AI app (Claude Code, Claude Desktop, Cursor or VS Code) call our makers directly, set up the local `comet-kit` MCP server using **[MCP.md](MCP.md)**.

## Licence

Our own licence — see `LICENSE`. Every image's origin and confirmation status is tracked in
`art/ORIGIN.md`.

### Release and packaging

`tools/release.py --version X.Y.Z` builds a reproducible zip (`dist/ghost-sprite-kit-X.Y.Z.zip`)
with fixed timestamps, sorted entries, and `dist/SHA256SUMS`. It packs:
- `addons/ghost_sprite_stack/` — Godot 4 addon with the confirmed `courier_bot` sample
- `web/` — the web pages with every confirmed sample (open them through a server: `python3 -m http.server` inside `web/`)
- `python/` — core pipeline scripts and `requirements.txt`
- `LICENSE` and `ORIGIN.md`

It refuses to run if `LICENSE` is missing or if a sample is marked unconfirmed in `art/ORIGIN.md`.
Run it twice and compare `SHA256SUMS` to verify reproducibility before publishing a draft release.

---
<img src="https://ghostchat.tech/icons/ghost-code-dev.png" width="20" height="20" alt="" align="top"> Built by [Ghost Code Dev](https://ghostchat.tech)
