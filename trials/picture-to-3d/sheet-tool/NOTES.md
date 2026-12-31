These are the notes of the tool as it stood in Ghost Game Skills. `scripts/` in them is this folder.

# A picture becomes a 3D model

At the end you have a `.glb` with feet at zero and the height you want, and a picture that shows it beside the drawing from every side.

**Only pictures the person may use.** Somebody else's character or a photo of a person is not a model to sell: ask whose it is.

## Which way

| You have | Do | What you get |
|---|---|---|
| A picture of a figure or a thing, best a sheet with front, side and back | **A. the AI** | a low-poly model in under a minute |
| A sheet, and you need separate parts (to rig, to swap clothes) | **B. parts** | an hour of work; the sides are simpler |
| A round thing, and nothing to download | **C. automatic** | barrels, rocks, fruit. Boxes and people come out as balloons |
| A heavy model from an AI, a shop or a scan | **D. make it light** | as good as the model was |

Stronger AI models (TRELLIS, TripoSG, Hunyuan3D) need a graphics card or a paid web page: read their licence, ask before anything is uploaded or paid, then take the model to **D**.

Needs: Blender as a Python module (`blender-python-models`, step 1; `BLENDER_PATH`) and `pip install opencv-python-headless numpy pillow`.

## A. The AI: TripoSR, on your own computer, built low-poly

Once:

```bash
pip install torch --index-url https://download.pytorch.org/whl/cpu
pip install einops omegaconf huggingface-hub transformers trimesh PyMCubes
```

Cut the sheet first (below), then give the front view, and the other views of the same figure:

```bash
python3.13 scripts/photo_model.py OUT/view_1.png hero.glb --back OUT/view_3.png --view left=OUT/view_2.png --tall 1.7
python3.13 scripts/compare.py hero.glb look.png
```

The first run downloads the trained model (1.7 GB) from huggingface.co. Under a minute for each model on four processor cores, under 16 GB of memory. Make several one after the other, not side by side.

The AI finds the shape. It is then built as flat triangles. Where one of your pictures looks straight at a facet, the picture itself lies on it (so faces and belts stay); elsewhere the facet gets one colour.

| Option | What it does |
|---|---|
| `--view left=SIDE.png` | a side view (`left`: the figure looks to the left edge; `right`), also `left45` and so on. Its mirror colours the other side |
| `--triangles 2500` | fewer: coarser |
| `--picture-from 2` | flat colours everywhere, the purest low-poly look; eyes get lost unless `--detail 2` |
| `--colours 22` | the palette of the flat facets |
| `--turned left30` | the first picture shows the figure turned that far |
| `--soft` | not low-poly: smooth, with the picture laid on |

The code of the AI is in `scripts/tsr/` (MIT, `scripts/tsr/SOURCE.md`).

## Cut the figures out (for A, B and C)

```bash
python3.13 scripts/cut_sheet.py sheet.png OUT
```

Open `OUT/views.png`: pink is what was cut away. Rows of figures, or other things beside them: one `--box X,Y,W,H` for each figure.

## B. A figure from its parts

You see what is an arm and what is a sleeve; the script does the geometry. About an hour for a character.

1. **Read the numbers off**, never by eye alone: a picture shown to you is scaled.

   ```bash
   python3.13 scripts/grid.py grid.png OUT/view_1.png --rows 0,370 --edges 14
   ```

2. **Write `parts.json`** beside the views. All numbers are pixels of the front view: x right, y down, z to the viewer.

   ```json
   {"tall": 1.7, "axis": 106,
    "views": {"front": "view_1.png", "left45": "view_2.png", "back": "view_3.png"},
    "parts": [
     {"name": "head", "sides": 10, "rings": [[28,82,136,-32,18], [80,77,142,-38,34], [127,103,116,4,26]], "slant": 0.12, "alone": true},
     {"name": "ear", "hull": [[39,74,-24], [62,80,6], [66,100,6], [48,90,-20]], "colour": "#e88074"},
     {"name": "cloth", "poly": [[92,300,29], [150,300,29], [151,418,35], [92,426,35]], "thick": 6},
     {"name": "foot", "along": "z", "rings": [[-14,49,68,664,701], [6,44,72,652,703], [38,50,66,690,703]]}]}
   ```

   A ring is `[y, left, right, back, front]`. About 30 to 40 parts: head, hair, ears, neck, body, hips, every piece of arm and leg, feet, cloth.
3. **Build and measure.** `--fit-depth` moves and stretches each part front to back until the turned view fits, so depths only have to be roughly right:

   ```bash
   python3.13 scripts/loft_model.py parts.json OUT/figure.glb --fit-depth --rows 40
   ```

4. **Look.** `OUT/figure_fit.png`: red is missing, blue is too much. Then from all sides:

   ```bash
   python3.13 scripts/compare.py OUT/figure.glb OUT/look.png
   ```

5. **Let someone who did not build it judge** (another agent, the person): a mark for each view and the five worst faults. Mend those, look again. Your own mark is too high: ours said 90 where the judge said 50.

| What you see | Cause and cure |
|---|---|
| Eyes or straps stretched round the side | `"slant"`: higher fills steep faces with the part's colour, lower keeps the drawing |
| A smear of another colour under a lock or an arm | `"alone": true` for the part behind |
| Patches on hair or a coat from the side | `"side": "#aa7766"` for that part |
| The head shows through the hair from the side | one more hull on each side, in the hair's colour |
| Thin cloth like a stick from the side | a thicker `poly`, with another z at each corner so that it wraps |
| Both feet must stand | end both at the same y, whatever the drawing's perspective says |

## C. A round thing, automatic

```bash
python3.13 scripts/build_model.py OUT/pot.glb front=OUT/view_1.png --kind thing --tall 0.4
```

With more views: `left=`, `back=`, `left45=`. `--kind figure` makes a quick rough person, for far away only.

## D. Make a heavy model light

```bash
python3.13 scripts/clean_model.py ai.glb light.glb --triangles 2500 --tall 1.7 --turn 90
```

It welds, throws crumbs away, takes triangles away, sets the feet and the height. `--look faces` gives one colour to each triangle.

## Then, always

`blender-model-check` for holes and flicker, `godot-3d-models-in-game` or `model-on-a-web-page` to try it. The model is unlit (it shows the drawing's colours); `--lit` when the game's lights should shade it. It has no bones: `blender-rig-and-moves` for moves, and overlapping parts may then need joining.

## Tried

Blender 5.3.1 as a module, PyTorch 2.16 on a processor, Linux. A figure of known parts was built to measure with its depth found from the side; a ball came out round; a duck and a helmet were cut and made light.
The low-poly way (A as it is now) on 20 low-poly character sheets, looked at, not marked by a judge: from front, side and back drawings most come out close to them;
without a back drawing the back is dark and patchy; white clothes on white paper can get white specks, and a floor shadow drawn on the paper can stay under the feet.
Two figures that touch come out as one: give each its own `--box`.
The smooth way before it (`--soft`) got 56 of 100 from a strict judge, the parts way (B) 50: neither was ready without hand work, above all at the sides.
Welding parts into one skin (`"join"`) is new and has not been tried.
Not tried: a graphics card, photos of real things with busy backgrounds, a finished game, bones on these models, Windows, Mac.
