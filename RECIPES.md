# Recipes

A recipe is JSON; each part is a solid shape of voxels. Reply with JSON only.

`[x, y, z]`: x is width, y is length (the front is at high y), z is height (0 is the ground).

```json
{"name": "shed", "size": [24, 20, 22],
 "palette": {"red": "#b5402f", "slate": "#4d5866", "cream": "#ede0c4"},
 "parts": [
  {"name": "wall", "shape": "box", "at": [3, 3, 0], "size": [18, 14, 10], "colour": "red", "noise": 0.05},
  {"name": "roof", "shape": "gable", "along": "y", "at": [1, 1, 10], "size": [22, 18, 10], "colour": "slate"},
  {"name": "doorway", "shape": "box", "at": [9, 15, 0], "size": [6, 2, 8], "cut": true},
  {"name": "door", "shape": "box", "at": [9, 15, 0], "size": [6, 1, 8], "colour": "cream"}]}
```

**Recipe:** `name` (no spaces), `size` (at most 64 a side), `palette`, `parts`. Optional: `states`, `fps`.

**Part, needed:** `name`, `shape`, `at` (low corner), `size` [width, length, height], `colour`
(palette name or `#rrggbb`). Later parts paint over earlier ones.

**Shapes**
- `box`, `cylinder`, `cone`, `sphere`, `gable` (a roof), `lattice` (a flat grid of bars).
- `along`: `x`, `y`, `z`: where a cylinder or cone points (`z`), or a gable's ridge (`y`).
- `top`: 0 to 1, how wide the far end of a box, cylinder, cone or gable is.
- `round`: box edge radius (`"round": 1`); keeps exact `size` and `at`.

**Extras**
- `cut: true` takes away from earlier parts. A well: stone cylinder, smaller cut, water.
- `noise`: 0 to 0.3 brightness change per voxel; `seed` picks the pattern.
- `mirror`: `x`, `y`, `xy`: adds the image across the grid's middle.
- `repeat`: `{"count": 4, "step": [0, 3, 0]}`, or in a ring:
  `{"count": 4, "turn": 90, "axis": "y", "pivot": [12, 18, 20]}`. Steps are whole.
- `turn`: the part moves by itself. Blades: `{"axis": "y", "pivot": [12, 18, 20], "to": 90, "steps": 6}` (16 steps at most).
  A door that stops open: `"loop": false`. A fixed tilt: only `"from": 30`.
- `glow: true`: a window or lamp that shines at night. `shadow: false`: casts none.
- `states`: `["seed", "ripe"]` in the recipe, and `"in": ["ripe"]` in a part shown only then.

**Make it look good**
- Only what was asked: no ground slab or props beside it, no people or animals.
- One thing, centred, filling `size`. "As big as a chair" is a size, not a chair.
- Its telling feature big; parts 2+ thick; contents smaller than what holds them.
- Doors, windows, signs: own parts 1 proud. Roofs overhang 1 or 2.
- 5 to 10 colours. Water deep blue, light streaks. Paint no light.

**In 3D:** glow is colour, shadow and noise are ignored, lattice is bars.
