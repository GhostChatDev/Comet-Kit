# 2D backgrounds

A game background in layers: sky, very far (mountains or islands, birds), far, middle, near, grass right in front, and particles in front of everything. Each scene has one big thing: a windmill, a great tree with lanterns, a castle, pyramids, a lighthouse, a clock tower, an igloo, a sunken ship with treasure, a rocket. Every layer is 1920×1080 and repeats sideways, so it can scroll for ever. No Blender: numpy and pillow only.

```bash
python3 backdrop/make.py meadow --mood day --look flat
```

```bash
python3 backdrop/make.py all --mood sunset --look paper
```

| | |
|---|---|
| scenes | `meadow forest mountains desert seaside town snow underwater space` |
| moods | `day sunset night snow dream` |
| looks | `flat paper paint crayon pixel` |
| seed | `--seed 7`: the same scene, arranged another way |

The `.json` beside the pictures lists the layers from far to near with `scroll`: how fast each moves against the camera (0 stands still, 1 moves with the ground). In Godot 4 that is the `scroll_scale` of a `Parallax2D` node, with `repeat_size` x = 1920.

Tried in Godot 4.7.2 (forest by day, seaside at night): seven `Parallax2D` nodes, no gap at any place of the camera. The Create page writes that project; what is not ready there it draws with Python inside the page. The drawings are simple shapes; a person judges whether a scene is pretty enough.

**Particles** (the `front` layer): petals in the meadow, leaves in the forest and town, seeds in the mountains, sand in the desert, sparkles by the sea, snow, bubbles under the sea, stardust in space; fireflies at night and sparkles in dreams. The sheet repeats sideways and up and down. In the `.json`, `drift` is how far it moves in pixels a second: in Godot 4 that is `autoscroll` on its `Parallax2D`, with `repeat_size` (1920, 1080).

A clear day in the meadow has a rainbow. At night the meadow, forest and mountains have northern lights, and other scenes a falling star.

`--moving` also writes `<name>-moving.webp`: a small moving picture that shows the layers sliding at their own speeds.
