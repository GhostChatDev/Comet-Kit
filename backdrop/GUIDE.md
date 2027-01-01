# 2D backgrounds

A game background in layers: sky, very far (mountains or islands, birds), far, middle, near, grass right in front, and snow or fireflies in some moods. Each scene has one big thing: a windmill, a great tree with lanterns, a castle, pyramids, a lighthouse, a clock tower, an igloo, a sunken ship with treasure, a rocket. Every layer is 1920×1080 and repeats sideways, so it can scroll for ever. No Blender: numpy and pillow only.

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

Not yet tried in Godot. The drawings are simple shapes; a person judges whether a scene is pretty enough.

A clear day in the meadow has a rainbow. At night the meadow, forest and mountains have northern lights, and other scenes a falling star.

`--moving` also writes `<name>-moving.webp`: a small moving picture that shows the layers sliding at their own speeds.
