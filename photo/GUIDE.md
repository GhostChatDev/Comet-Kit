# One picture becomes a 3D thing

Our own code and math: no trained model, no network, no cost. It suits **one simple thing or creature in front of a
plain wall**, or **on a table**: a mug, a lamp, a tree, a toy, also a flat drawing on white paper.

![Our own test pictures and what came out](photo-to-3d.jpg)

## How it works
1. **Find** (`find.mjs`, `zones.mjs`): the wall is worked out from the rim of the picture. A soft darker place is only a
   shadow. Paint is told from shade by its edge: paint changes at once, shade slowly. When the rim of the picture is not one plain
   wall, `table.mjs` reads both edges of every row, so it knows wall and table, and then weighs each dot: more like the thing or not?
2. **Trace** (`curve.mjs`): outlines as few points with a smooth curve through them. A dot on the edge is part wall and part
   thing; how much of each says where in the dot the edge runs.
3. **Forms** (`shape.mjs`, `solid.mjs`): `turn` is an outline spun round an upright axis. The widest ring that fits at each
   height has an exact formula, and the steepest view that still explains the outline tells how far the camera looks down.
   `puff` is a skin held at the outline and pushed from inside: a round outline gives exactly a ball.
4. **Light** (`light.mjs`): ten numbers for the whole picture: where the lamp hangs, how strong and how big it is, the soft light
   from all round, the glint. Red, green and blue are read one by one, because a white glint and a bright side differ in that.
5. **Measure** (`match.mjs`): our model is drawn in that light, as a camera would, and compared with the picture.
6. **Solve** (`polish.mjs`): every number of the form is moved a little, once, to see how the picture answers. One set of
   equations then moves all of them together, the camera's angle and distance too.
7. **Sculpt** (`bumps.mjs`): on soft things, lumps and hollows from the shade, from big to fine. Neighbours want the same height.
8. **Bake** (`bake.mjs`): paint, relief, grain and soft shade are pressed as pictures onto a light net, for GLB and STL.

`make.mjs` runs these in rounds. A change stays only when the match goes up; the answer lists every round, also the dropped ones.

## What the match says, and what it does not
`match` is 0 to 100: 40 parts outline, 25 colour, 15 light, 20 form (how light changes from place to place). The picture itself
gets 100. **It sees only the front.** Our five test things have a known true side, which the code never sees:

| Thing | Match | True side overlap |
|---|---|---|
| Mug | 90.4 | 99% |
| Lamp | 90.3 | 96% |
| Tree | 90.7 | 82% |
| Creature | 91.2 | 78% |
| Wave (a board: its thickness cannot be seen) | 91.5 | 53% |

Shown by `SAY=1 node --test tests/photo_turned.test.mjs tests/photo_soft.test.mjs`.

**A high match can lie.** On 31 December 2026 the creature, the tree and the wave all had 90 and more while the wave was full of gouges:
the solver had bent the form to please one camera. We compared the directions of the surface with the true ones and changed the
method, not the score: neighbouring lumps now hold each other, and what no lamp shades is a board. So always look from all sides.

## On a table, as a phone takes it
A phone photo has two backgrounds with a line between them, wood grain, a shadow, noise, sharp rims and more contrast than the light had.
**No real photo has been through this yet.** `tools/phone_photos.py` draws our own things that way, through a model of such a camera:

![Our own things on a table, and what came out](on-a-table.jpg)

| On a table | Match | On a white table | Match |
|---|---|---|---|
| Mug | 89.6 | Mug | 89.0 |
| Bird | 89.5 | | |
| Tree | 87.9 | | |
| Lamp | 87.0 | | |
| Creature | 86.6 | | |

They stay 1 to 5 below the plain wall. Most is colour: a phone turns the shade of orange redder, and our light does not do that. The
creature also comes out too thick or thin in places from the side: 70% overlap, against 78% from the plain picture. The hole of the
lamp's shade is lost, and a small nose takes its own shadow with it. In a smaller trial with ten pictures (mug and creature; dark, white
and slanted table, rough cloth, a picture on the wall) only the creature was not cut out well: the picture hung right behind its ears.

## The recipe
Units: the thing is 100 high in the picture. Points are `[across, up]` as the camera sees them, 0 across is the axis; a third
number 1 makes a sharp corner.

```json
{"kind":"photo","name":"mug","pitch":14,"base":6.7,"palette":{"blue":"#4080b6","dark":"#26262b"},
 "parts":[
  {"name":"body","form":"turn","line":[[25,0,1],[33,6],[36,44],[39,84],[36,87,1]],"open":{"wall":4,"floor":7},"colour":"blue"},
  {"name":"handle","form":"puff","lines":[[[36,80],[52,76],[62,55],[52,34],[34,28],[36,36],[48,42],[53,55],[48,68],[36,72]]],"colour":"blue"}],
 "marks":[{"colour":"dark","lines":[[[-6,50],[0,56],[6,50],[0,44]]],"rise":1}],
 "strokes":[{"line":[[-20,20],[0,17],[20,20]],"width":2,"depth":-0.6}]}
```

| Word | Meaning |
|---|---|
| `pitch`, `far`, `base` | how far the camera looks down in degrees; how far away it is (100 = one height of the thing); how high the foot of the axis shows |
| `turn` | `line` = half outline `[radius, height]` from foot to top; `open` = wall, floor and `lip` (its roundness) of a cup |
| `puff` | `lines` = outline, then its holes; `deep` = thickness (1 = as its width asks); `flat` = half the thickness of a board; `z` = forward; `bumps` = lumps `[across, up, radius, height]` on the front |
| `marks` | paint: `lines`, or `band` = two heights right round a turned part; `rise` stands out, `shine` 0 to 1, `back` = also behind |
| `strokes` | lines drawn by hand and sculpted: `depth` below 0 is a groove, above 0 a ridge |
| `grain` | `size` and `depth` of a rough skin; found by itself when the thing is rougher than the wall |

**To mend a result:** look at the preview, change the recipe (a corner of the mouth, a fold, the depth of a tail), pass it with the
same picture, compare the match and look again. When the match is high and it feels wrong, the eye wins.

## Limits
- One picture shows one side. Things turned to the camera, lying or strongly slanted are not understood.
- On a table: leave space round the thing, and nothing right behind it. Lamp light from one side is best, no flash.
- White things on a white wall, busy walls, glass, fur, thin lines (a mouth of one or two dots) are lost or refused.
- Soft things: the back stays smooth, bark-like creases can appear on thin parts, a dark wing beside a dark body can run into it.
- One picture takes 10 to 45 seconds. Spots at the edge show on the back too.
- An animal is one soft form: it has no bones yet.

## A depth picture as a hint (optional, off by default)
A person may bring a grey **depth picture** of the same whole picture, near is bright, and pass its name as `depth`. Comet Kit makes
none, holds no trained model and downloads nothing. It speaks only about the big forms (lumps of 7 units and more) and stays away
from the outline, where depth pictures smear; the shade does the rest. How far our surface looks away from the true one, in degrees
(middle value), on our own test things. No real depth model was run for this; "spoiled" is the true depth made small, blurred, warped and noisy:

| Thing | Without | Spoiled depth | True depth |
|---|---|---|---|
| Tree | 9.5 (match 90.8) | 6.3 (90.0) | 4.6 (90.1) |
| Bird | 13.4 (89.0) | 10.9 (89.0) | 8.7 (89.2) |
| Creature | 8.1 (91.4) | 8.6 (90.6) | 8.0 (90.7) |

So it helps where the shade is hard to read, and not everywhere: look at both. We also tried to pass the true scale of the depth. It
gave next to nothing and made the tree worse with a spoiled picture, so it is not there.

`python3 tools/depth_picture.py results.npz mug_depth.png` turns the numbers of an outside tool into such a picture.

**Outside tools and their licences** (read on 31 December 2026 in the code repository of
[Depth-Anything-3](https://github.com/ByteDance-Seed/Depth-Anything-3); the pages of the single weights could not be opened from here, so
check them before you use one): code Apache-2.0; weights SMALL, BASE, METRIC-LARGE and MONO-LARGE Apache-2.0; LARGE, GIANT and
NESTED, also as 1.1, are CC BY-NC, so **not for anything sold**. Its default is a NESTED one: always name another with `--model-dir`.
It needs PyTorch and about twenty more packages, so it stays outside and is the person's own choice. By its manual, not run by us:
`da3 image mug.jpg --model-dir depth-anything/DA3-SMALL --export-format mini_npz --export-dir out`, then `out/exports/mini_npz/results.npz`.

## Where the method comes from
Learned, no code taken: outline first, from stiff to fine, recorded rounds and measures side by side from
[image-to-sculpt](https://github.com/gokayfem/image-to-sculpt) (MIT); judging a part's build and its joints first from
[img2threejs](https://github.com/img2threejs/img2threejs) (Apache-2.0). Image-to-sculpt uses trained models for depth and for the
sides nobody saw. We do not, so our back is simpler and it costs nothing.

## Three views: front, left side, back
Give `make_from_picture` one wide picture with the three in that order, or the front as `picture` plus `side` and `back`
as their own files (`views.mjs`). They are lined up by height. The left side gives the depth; the back gives the rear shape and
colours, so a backpack or a tail comes out. This way makes no recipe and no match score: look at the preview. The web page
`site/photo3d.html` uses the same shape maths (`site/photo3d-build.js`), and also takes one picture, guessing the back.
