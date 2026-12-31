# Machine parts

A part is JSON, sizes in millimetres. Reply with JSON only. x is right, y is back, z is up.

```json
{"kind": "part", "name": "bracket", "material": "pla",
 "params": {"w": 60, "t": 5, "screw": 5.5},
 "parts": [
  {"name": "plate", "shape": "box", "size": ["w", 30, "t"], "round": 4},
  {"name": "wall", "shape": "box", "size": ["w", "t", 30], "at": [0, "15-t/2", 0]},
  {"name": "screws", "shape": "hole", "d": "screw", "at": ["-w/2+10", -4, "t"],
   "countersink": 10, "grid": {"count": [2, 1], "step": ["w-20", 0]}}]}
```

**`at` is the middle of the bottom of a shape.** For a hole it is the middle of its top, on the face you drill. Steps are done in order: each adds, or takes away with `"cut": true`.

**Named sizes:** put the important ones in `params`, then use them: `"w/2 - 4"` (+ - * / min max). To change a part later, change a param.

**Shapes and their sizes**
- `box`: `size` [x, y, z]; `round` (upright corners), `chamfer` (top and bottom edges)
- `cylinder`: `d`, `h`; `chamfer`
- `cone`: `d` (bottom), `d2` (top), `h`
- `tube`: `d`, `inner`, `h`
- `sphere`: `d`
- `prism`: `sides`, `d` (across corners), `h`
- `slot`: `length`, `width`, `h`
- `extrude`: `points` [[x, y], ...], `h`; `round`
- `revolve`: `profile` [[radius, z], ...], spun about the z axis
- `gear`: `teeth`, `module`, `h`; `bore`
- `hole`: `d`; `depth` (else right through), `countersink` (screw head `d`), `counterbore` {"d", "depth"}

**Place and copy**
- `axis`: `x` or `y` lays a shape along that axis. A hole then drills towards minus that axis.
- `turn`: [rx, ry, rz] degrees about `at`.
- `repeat`: {"count", "step": [x, y, z]}. `grid`: {"count": [nx, ny], "step": [sx, sy]}.
- `ring`: {"count", "center": [x, y]}, around the z axis. `mirror`: `x`, `y` or `xy`, across the origin.

**Make it work**
- Walls 1.2 mm or more. Screw holes: M3 3.4, M4 4.5, M5 5.5 mm.
- Parts that move against each other need 0.3 mm of play.
- Centre the part on x and y, stand it on z = 0. Overlap shapes that must join by 0.1 mm or more.

**From plain words, without an AI:** `node tools/make_part.mjs "an L bracket 60 x 40 x 5 mm with 4 M4 holes" out/bracket`. It knows plates, brackets, flanges, spacers, washers, knobs, gears, pulleys, wheels, boxes, hooks, motor mounts, bearing blocks, shaft clamps and hinges, says what it guessed, and writes the recipe beside the files so you can go on from there.
