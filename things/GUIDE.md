# Things: any 3D object from a recipe

A thing is a JSON recipe of simple shapes. Code builds it as a 3D model (GLB) in the look you ask for. Furniture and houses are the ready examples; the same shapes make a chest, a tree, a cart or any other object. Your own AI can write the recipe from a sentence; run it with `things/make.py`.

Ten are ready: chair, table, bed, lamp, shelf, door, fence, well, cottage, shop. For places there are also tree, pine, palm, bush, rock, tent, campfire, boat, snowman, mushroom.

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

The plain Blender app works too. It has no pillow, so it makes models and no pictures:

```bash
blender -b --factory-startup -P things/make.py -- chair --look low
```

`--colour roof=#3f6fa8` gives one of the recipe's colours anew. Files go to `build/things/`. Their colours lie in a small picture (`things/palette.py`), because Godot ignores colours that sit on the points; `--points` leaves them there.

| Look | What |
|---|---|
| `toy` | chunky, round and shiny, with a little face |
| `anime` | two tones and an ink line |
| `paint` | brush strokes and an ink line |
| `low` | clear flat facets |
| `pixel` | pixel art; a picture only, not a model |
| `smooth` | soft edges |
| `blocks` | little cubes |
| `clay` | pressed by fingers, matte, with a face |
| `paper` | card in three shades with a pale cut edge |
| `candy` | glossy sweet colours with icing on top |
| `crayon` | storybook strokes and a wobbly line |
| `felt` | soft stuffed cloth with stitches |

## Writing a good one

1. Sizes in hero heights: a seat 0.42, a table top 0.6, a door 1.1 or more, a cottage wall 1.4.
2. Start with the big shapes, then the small ones that tell what it is (handle, hinge, windows, fruit).
3. Every part touches or overlaps another one, and the lowest ones stand on z 0. `at` is the middle of a part.
4. Sink small parts a little into the big ones; two faces in the same place flicker.
5. Four to six colours. Rounded parts (`round`) look friendlier.

```json
{"name": "treasure chest", "colours": {"wood": "#94572f", "gold metal": "#e8b040"}, "face": [0, 0.2, 0.05, 0],
 "parts": [
  {"name": "base", "shape": "box", "size": [0.6, 0.4, 0.3], "at": [0, 0, 0.15], "colour": "wood", "round": 0.03},
  {"name": "lid", "shape": "tube", "size": [0.4, 0.4, 0.6], "turn": [0, 90, 0], "at": [0, 0, 0.3], "colour": "wood"},
  {"name": "bands", "shape": "box", "size": [0.06, 0.43, 0.33], "at": [0.2, 0, 0.17], "mirror": "x", "colour": "gold metal"},
  {"name": "lock", "shape": "box", "size": [0.11, 0.05, 0.13], "at": [0, -0.21, 0.29], "colour": "gold metal", "round": 0.02}
 ]}
```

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
- Opened in Godot 4.7.2: cottage, door, chair in low poly, toy and felt. Paint, paper, crayon and felt have a grain as their picture, so each of their colours is a paint of its own (`things/grain.py`); all twelve looks of the bed were looked at in Godot on 2027-01-01.
- The toy look changes proportions (shorter, wider at the top); doors stay higher than the hero.

## The web page

`site/things.html` shows every thing in every look. Its files are in `site/things/`; write them again after a change:

```bash
python3 things/page.py
```

With the plain Blender app only the model files: `blender -b --factory-startup -P things/page.py -- --models`. In these files every point also says which colour of the recipe it has, so that the Create page can paint a roof anew (`site/create/retint.js`).
