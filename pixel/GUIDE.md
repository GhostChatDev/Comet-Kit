# Pixel art

A picture is JSON, sizes in pixels. Reply with JSON only. x goes right, y goes down.

```json
{"kind": "pixel", "name": "knight", "size": [18, 23], "outline": "dark", "shade": true,
 "palette": {"steel": "#8f9bb3", "blue": "#3f6fa8", "skin": "#e8b48a", "red": "#c24b3f", "ink": "#26262b"},
 "parts": [
  {"name": "leg_l", "shape": "rect", "at": [6, 17], "size": [2, 5], "colour": "steel"},
  {"name": "leg_r", "shape": "rect", "at": [10, 17], "size": [2, 5], "colour": "steel"},
  {"name": "arm_l", "shape": "rect", "at": [3, 12], "size": [2, 5], "colour": "steel"},
  {"name": "arm_r", "shape": "rect", "at": [13, 12], "size": [2, 5], "colour": "steel"},
  {"name": "body", "shape": "rect", "at": [5, 11], "size": [8, 6], "round": 1, "colour": "blue"},
  {"name": "head", "shape": "ellipse", "at": [5, 4], "size": [8, 8], "colour": "skin"},
  {"name": "helmet", "shape": "rect", "at": [5, 3], "size": [8, 3], "round": 2, "colour": "steel"},
  {"name": "plume", "shape": "rect", "at": [8, 2], "size": [2, 1], "colour": "red"},
  {"name": "eyes", "shape": "pixels", "at": [7, 8], "rows": ["x..x"], "key": {"x": "ink"}}],
 "clips": {"walk": {"frames": 4, "fps": 8, "move": {
  "leg_l, arm_r": [[0, 0], [0, -1], [0, 0], [0, 0]],
  "leg_r, arm_l": [[0, 0], [0, 0], [0, 0], [0, -1]],
  "body, head, helmet, plume, eyes": [[0, 0], [0, -1], [0, 0], [0, -1]]}}}}
```

`size`: up to 128 x 128. Later parts paint over earlier ones.

**Shapes**
- `rect`: `at`, `size`; `round` cuts its corners.
- `ellipse`: `at`, `size`.
- `line`: `points` [[x, y], ...]; `width`.
- `polygon`: `points`, filled.
- `pixels`: `at`, `rows` of text and a `key` from letter to colour. `.` is empty.

**Extras:** `cut: true` takes pixels away. `mirror: "x"` adds the mirror image. `repeat`: {"count", "step": [x, y]}. `noise`: 0 to 0.3, with `seed`.

**Whole picture**
- `outline`: `"dark"` (a darker line in the colour beside it), a colour, or leave it out.
- `shade: true`: light from the upper left.
- `tile: true`: a ground or wall tile that repeats; shapes leaving one side come back on the other. No outline on tiles.
- `views`: ["down", "right", "up"] for a character; a part with `"in": ["up"]` shows only there. `flip`: {"left": "right"} makes a view by mirroring.
- `clips`: named animations. `move` shifts a part in each frame ("head, hat" moves both), `hide` lists the frames a part is not drawn: {"eyes": [3]}.

**Look good:** 16 to 48 pixels; 4 to 8 colours; a clear outline shape; one bright accent; eyes dark and simple.
