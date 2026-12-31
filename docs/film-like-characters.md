# How we make 3D characters that look like film, by code

What we learned on 30 and 31 December 2026. No trained model, no paid service: only shapes written as formulas, and pictures
worked out from them. Read this before you make or change a 3D character, for the kit or for a game.

![The same body and armour, above by our old way, below by this way](lizard-guard.jpg)

Above: our old way. Below: the same body, armour and pose by the four steps. The jump came from steps 2 and 4.

**Where the code is** (people are on the site, in the four steps of the Studio; the rest is work in progress): branch `claude/smooth-s-sculpt`, folder `site/smooth/sculpt/`
(`bake-*.js` the guard, `body-*.js` people), and `docs/sculpt-plan.md` there for how it goes into the Studio. Newer faces
and hair: `claude/sculpt-face` and `claude/sculpt-hair`. Words to characters, 29 kinds: `claude/smooth-2-kit`.

## The rule: code + math + hand drawn, then sculpt and bake
The owner, 31 December 2026: "code + math + hand drawn", "always do new sculpt and bake", "combine those". One recipe, every time:

| Step | What it does | For example |
|---|---|---|
| 1. **Code** | builds the form, so it can turn, move and change | body, net, bones, clothes as their own pieces |
| 2. **Math** | finds the exact numbers against a goal, instead of guessing | a solver that fits the face, the light and the flow of the hair to the goal pictures |
| 3. **Hand drawn** | gives it life, by lines and shapes drawn with an artist's eye | the line of a brow, the corner of a smile, big hair locks, folds, brush marks |
| 4. **Sculpt** | turns all three into real detail in the formula | pores, wrinkles, grooves in the hair, seams, grain, scales |
| 5. **Bake** | presses that detail onto a light model for a game | colour, normal, roughness with shade and metal |

- After step 3 the math checks that nothing drifted. After step 5 look big from all sides, and go round again from the weakest step.
- Hand drawn means curves and strokes kept as our own points in the recipe, so they turn and move with the model, and they are
  sculpted and baked like the rest. It never means a picture laid over it. The owner's own drawings and goal pictures lead.
- Colour alone on a smooth form is not finished work. What is live stays; the new way comes beside it.
- By hand alone we got stuck: six faces went from 48.5 to 55.2 of 100 in a day. Math alone can score well and look dead.
  If a face scores high and feels wrong, the eye wins.
- Learned something new? Add it here, also when it failed.

## The one idea that made the jump
A studio sculpts millions of triangles and then presses the detail onto a light model. **Our form is a formula, so we need no
fine net at all.** Each dot (texel) of the light model's picture walks along its normal to the formula's true surface and reads
there: the exact normal, how the surface bends, how open the place is, and which material it is. Detail as fine as we like.

## The order of work
1. **Goal sheet.** Front, side, back and close up of the same character. One picture leads. Write down heights in heads, colours
   in hex, a material for every piece. One view alone lets depth drift: a face can fit from the front and be wrong from the side.
2. **Score first.** Before building, make a small tool that measures ours against the goal: outline, places of the features,
   colour by zone, light to shade, highlights, fine detail. Test the tool: the goal scores 100, a blurred goal clearly less, a
   swapped person about 50. Then every round has a number. The number is not the judge of charm: look big too.
3. **Block-out.** Big simple forms. Size, build, outline. Do not go on while the black outline is wrong from three sides:
   detail never saves a bad outline.
4. **Sculpt.** Big forms, then middle, then fine. Clothes and armour are their own pieces with thickness, never painted on skin.
5. **Net.** Light, four sided, with loops round eyes, mouth, shoulders, elbows, knees, fingers.
6. **Bake and texture.** Colour, normal, and roughness with shade and metal.
7. **Bones, moves, GLB, a test in the real engine.** Then someone who did not build it gives points, and the worst fault goes
   first: outline, face, light, detail.

## Light: the reason faces looked like grey clay
Our first people had good shapes and nearly the right skin colour, and still looked like clay. The light was worked out on
screen colours. **Work in linear light and turn into screen colour (sRGB) only at the end.**
- Key light, seen from the camera: `(-0.262, 0.643, 0.720)`, big and soft. Wrap: `max(0, (n.L + 0.2) / 1.2)`.
- Shade on skin turns **warm**, never grey: ambient `(0.16, 0.02, 0.02)`. Cool light on the far edge:
  `(0.54, 0.85, 1.17) * (1 - n.z)^3`. Above 0.8 let the brightness bend softly to 1.
- Warm hollows that also live in a plain GLB: `rgb *= (ao^0.6, ao, ao^1.15)`.
- Contact shadows make a head sit: under the chin, the fringe, the nose, the upper lid, the collar. March the field to the light:
  `s = min over t of clamp(10 * d(p + t*L) / t, 0, 1)`.
- Bake only soft shade and a weak warm tint into the colour. A painted key light is wrong as soon as the game turns.

## Sculpt: forms
- Every piece is its own solid `F`. A texel walks only on its own piece, so it can never catch another part.
- **Shell** (plate, strap, coat) on a body: `r` = its outline region, `e = -r`, `p` = distance to the body, then
  `t = thick + trim * clamp(1.7 * (1 - |e - half| / half), 0, 1)` and
  `F = max(p - t, r, (p - t + bevel + r) * 0.75, -(p + sink))`. The third part is a true chamfer and is needed.
- Make the outline region clearly larger than the body plus its thickness, or the whole plate counts as edge and turns to trim.
- **Folds** start where cloth is held: `w = sin(a * rays + r * 17)` round a pin, height
  `depth * (0.35w - 1.3(|w| - 0.55))`, fading with distance.
- **Scales**: rows along the bones like roof tiles, `v` runs with the logarithm of the row size so rows shrink to the face.
- Stitches, engraving and hems lie at a fixed distance `e` from the edge of their piece. Scratches are cuts of random planes.

## Bake (per texel; units of a figure 2 high)
- Walk: `t1 = -F(x)`, one secant step, never further than 0.018. Under 1% may miss (we had 0.2%).
- Normal from 4 samples (step 0.0012). Bend from 4 samples at 0.009: convex = edge, concave = hollow.
- Openness from the nearest distance at 0.012, 0.032 and 0.08 along the normal.
- Fine relief is a height function that lives only in the normal picture; limit its slope to 1.3.
- **Smart masks**, as studios use: bright worn metal where it bends out, dirt where it bends in or is closed, dust from above,
  mud from below, large soft changes in every colour, and shine that differs inside one material.
- Fast enough by: the body field kept on a lazy grid (read by a quadratic B-spline), part lists for each small cube, early return
  outside an outline, and a cache for openness. 39 s became 21 s at 1024 for 31,700 triangles, one thread in Node.

## People
- 5 to 7 heads high. Sections of the body are rounded boxes along the bones, from measures (shoulder, waist, hip, muscle, fat).
- **A template net beats a grown net.** One net made by code, laid on the formula: all four sided, five fingers, eye and mouth
  loops, bone weights and texture layout, 20,000 triangles in about 1.1 s. A net grown from a direction field took 15 s and lost
  fingers, eyes and mouth.
- **Faces**: find the goal's points by eye (about 44), then fit the face's numbers to them by least squares through the camera.
  Our error went from 5.2 to 2.2 pixels in the study. Keep left and right the same, keep numbers bounded.
- **A smile** is form, not paint: mouth corners up and in, a cheek that lifts, the lower lid slightly up.
- **Lips**: two soft rolls with a closed line, a soft edge, a little more shine than skin. No black slit.
- **Eyes**: a bulging clear cap, a dark ring round the iris, brighter lower half with streaks, the white darker under the lid,
  a thin wet line, and one window light in the **same** corner of both eyes.
- **Skin**: redder ears, nose tip and cheeks, cooler jaw on men; soft mottle, pores about 1.5 mm, freckles, stubble as dots,
  wrinkles as soft grooves. All in space, not in the layout, so no seam shows.
- **Brows and lashes** are small cards of hairs. An inner end that is low reads as anger: check the mood of every face.

## Hair, beard, cloth
- Hair: a closed cap under it, then locks along guide lines on the head, then a few loose strands. Strand picture: noise across
  the lock at 12, 60 and 200 cycles, darker root, lighter tip.
- Cut-out edges (alpha MASK) nearly everywhere; see-through (BLEND) only for a few strands. It sorts wrongly otherwise.
- Stylised heroes: a few **thick** grooved locks. Light, clear from far, and they can swing.
- Short hair: dots painted into the skin for the fade, plus 6 to 8 thin cut-out shells. A beard grows from thin to thick.
- Cloth: a rounded folded edge 3 to 4 mm thick, a stitch row just inside it, seams, weave and fuzz. It must never be a paper sheet.

## What a plain GLB keeps in Godot 4.7
| Keeps (values read after an import) | Loses |
|---|---|
| see-through alpha with its roughness, glow and its strength | real glass (`transmission`) and `clearcoat` |

So water and glass are alpha, a little glow and painted bright edges. By what we know, and **not yet tested**: skin that lets
light through, hair shine along strands and the studio's lights do not travel in a GLB, so bake a weak version and ship a small
scene with the lights. Colours kept only in the points of a model come out **white** in Godot: always give a picture or a material.
A game's own look can throw pictures away too: a cartoon shader that reads only the plain colour makes the best model flat.

## What failed, so nobody does it again
| Tried | What happened | Do this |
|---|---|---|
| A bevel by thinning the plate near its edge | 1,000 to 3,500 open edges in the net | the chamfer in the shell formula |
| Starting a union of parts at 0.07 | surfaces moved by 6 mm | start at 1e9, clamp after |
| Features cut into the head | dents and beads round eyes and mouth | eyes pass through a smooth skin, lids on spheres round the eye |
| A hollow behind the eye | net corners fell in, slits under the eyes | no hollow |
| Lids laid on the field | the ball showed through, a doll's stare | lids by formula round the ball |
| Fingers fitted to the whole hand | they grew together | each finger fits its own form |
| One more even split of the net | 48,000 triangles | cut strips one by one by need |
| Mirrored halves in the layout | 27% of triangles turned over | turn the mirrored start first |
| More polish on round toy forms | 5.6 to 6.1 of 10, only 2 of 20 reached 7 | change the method, not the polish |
| Adding grain for the detail score | at most 1.7 points and an uglier picture | real relief |

## Honest state on 31 December 2026
- Guard: 5.5 of 10 against film pictures that would be about 9. Head too small, plate edges ragged up close.
- First people: 48.5 of 100 on the score tool. Newer skin and hair are being joined.
- Not proved yet: bones and moves on a baked figure, a whole figure in Godot, a phone's speed, the 29 kinds by this way.
