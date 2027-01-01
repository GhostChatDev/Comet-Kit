# Things: furniture and houses from a recipe

A thing is a JSON recipe of simple shapes. Code builds it as a 3D model (GLB) in the look you ask for.

Ten are ready: chair, table, bed, lamp, shelf, door, fence, well, cottage, shop.

## Make one

Needs Blender as a Python module (Python 3.13), which is not part of the kit's own requirements:

```bash
python3 -m pip install bpy==5.3.1 numpy pillow
```

```bash
python3 things/make.py chair --look toy --picture
```

```bash
python3 things/make.py all --look anime
```

Files go to `build/things/`.

| Look | What |
|---|---|
| `toy` | chunky, round and shiny, with a little face |
| `anime` | two tones and an ink line |
| `paint` | brush strokes and an ink line |
| `low` | clear flat facets |
| `pixel` | pixel art; a picture only, not a model |
| `smooth` | soft edges |
| `blocks` | little cubes |

## The recipe

x: ahead, y: away from us, z: up. **1 = one height of the hero.** A thing stands on z 0.

| Word | What |
|---|---|
| `colours` | name -> "#rrggbb". `metal` in the name shines, `glow` lights by itself |
| `parts` | shapes, each with `colour`, `at`, `turn` (degrees), `bone`, `round`, `mirror` ("x", "y", "xy"), `repeat` (`count` with `step`, or `round_about` an axis through `middle`), `cut: true` (takes away from what stands there) |
| shapes | `box ball tube cone` with `size`; `ring` and `pipe` (`path`) with `thick`; `turned` (`profile`: [from the middle, height]); `plate` (`outline` in x and z, so `deep`) |
| `bones`, `moves` | `"wing": {"at": [-0.33, 0, 0]}`; a move has `seconds`, `loop` and `keys`: bone -> [{"at": 0..1, "turn", "move", "size"}] |
| `face` | where the toy's face goes: [across, height, size, turn] (turn 0: looks to -y, 90: to +x) |

The tool says what code can see: a part that floats, a thing not on the floor, a hole in a part's skin. Whether it is pretty, a person decides.

## Limits

- The toy and blocks looks of houses are heavy for a game (the shop most of all).
- Not yet tried in Godot.
- The toy look changes proportions (shorter, wider at the top); doors stay higher than the hero.

## The web page

`site/things.html` shows every thing in every look. Its files are in `site/things/`; write them again after a change:

```bash
python3 things/page.py
```
