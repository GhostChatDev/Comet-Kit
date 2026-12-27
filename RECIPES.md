# Recipes

A recipe is JSON. Each part is a solid shape in a grid of voxels. Reply with JSON only.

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

**Recipe:** `name`, `size` (at most 64 a side), `palette`, `parts`. Optional: `states`, `fps`.

**Part, needed:** `name`, `shape`, `at` (low corner), `size` [width, length, height], `colour`
(palette name or `#rrggbb`). Later parts paint over earlier ones.

**Shapes**
- `box`, `cylinder`, `cone`, `sphere`, `gable` (a roof), `lattice` (a flat grid of bars).
- `along`: `x`, `y` or `z`. The way a cylinder or cone points (`z`), or the ridge of a gable (`y`).
- `top`: 0 to 1. How wide a box, cylinder, cone or gable is at its far end.
- `round`: a box's rounded edge radius (like `"round": 1`); it keeps its exact `size` and `at`.

**Extras**
- `cut: true` takes away from the parts before it. A well: stone cylinder, smaller cut, then water.
- `noise`: 0 to 0.3, a slight change of brightness per voxel. `seed` picks another pattern.
- `mirror`: `x`, `y` or `xy`. Adds the mirror image across the middle of the grid.
- `repeat`: `{"count": 4, "step": [0, 3, 0]}`, or in a ring:
  `{"count": 4, "turn": 90, "axis": "y", "pivot": [12, 18, 20]}`.
- `turn`: the part moves by itself. Blades: `{"axis": "y", "pivot": [12, 18, 20], "to": 90, "steps": 6}`.
  A door that opens and stops: add `"loop": false`. A fixed tilt: only `"from": 30`.
- `glow: true`: a window or lamp that shines at night. `shadow: false`: casts none.
- `states`: `["seed", "ripe"]` in the recipe, and `"in": ["ripe"]` in a part shown only then.

**Make it look good**
- Every part must fit inside `size`. Centre the thing in the grid: it turns about the middle.
- Make parts 2 or more voxels thick. Let a roof hang over the walls by 1 or 2.
- Give doors, windows and trim their own parts, 1 voxel proud of the wall, and their own names.
- Use 5 to 10 colours: one main colour, a darker and a lighter one, one bright accent.
- Do not paint light or shadow. The viewer adds light when it draws.

**As a 3D model:** glow is a glowing colour, shadow means nothing, a lattice is its real bars, noise is left out.
