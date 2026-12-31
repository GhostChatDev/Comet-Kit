# People: a character studio in the browser

Page: `site/people.html`. Shape a grown person with 12 sliders, choose skin, eyes, hair and outfit, see them stand, walk and
punch, and save one GLB for Godot 4. No account, no server: the person is kept on the device.

## How it is made
Code, math and hand drawn, then sculpt and bake (`docs/film-like-characters.md`).

| Step | Where |
|---|---|
| The body and head as one formula, and one net laid on it | `people/form/` (from the branch `claude/sculpt-face`; the body is new) |
| What each slider does | `MAKES` in `people/form/person-net.js` |
| Clothes: faces of the body net pushed out, and loose pieces laid on them | `people/wear-pieces.mjs`, `people/wear-outfits.mjs` |
| Folds, seams, stitches, leather, metal | `people/cloth.mjs`, baked by `people/cloth-bake.mjs` |
| Skin, hair, brows, lashes | `people/skin.mjs`, `people/hair.mjs` |
| Everything packed for the page | `people/make.mjs`, `people/pack.mjs`, `people/pictures.py` |
| Choices to a dressed person | `site/person-kit.js` |
| Moves, solved for each body | `site/person-moves.js`, `site/person-pose.js` |
| The saved file | `site/person-glb.js` |

After a change in `people/`:
```bash
node people/make.mjs && python3 people/pictures.py && node tools/people_cards.cjs
node --test tests/people.test.mjs tests/people_godot.test.mjs tests/people_browser.test.mjs
```

## The one idea
**Every person has the same corners.** A slider is only a list of how far each corner moves. So any hair, outfit and move fits
any body, and clothes can't come apart from the skin: they are the skin's own corners, pushed out.

## In the saved file
- 41 bones. Moves: `idle` and `walk` go round, `strike` plays once. Idle blinks.
- Shape changes you can still move in Godot: muscle, weight, head, jaw, eyes, nose, mouth, and the moods glad, angry, afraid,
  tired, blink. Build, height, shoulders, hips and legs move the bones too, so they are fixed when you save.
- The walk stays on the spot. Its real stride is in `moveOf(rig, "walk").stride`: move the person by stride / seconds.

## Learned
| Tried | What happened | Do this |
|---|---|---|
| Evening the clothes after the folds were put in | the folds were ironed out | folds come last |
| A foot rolled flat in one piece | laces on the heel | an inner and an outer half |
| One height for the hips over the whole walk | the person walked crouched | sink only where a leg needs it, as one smooth curve |
| One joint in each finger | no fist | two joints |
| `idle` as a name | played once in Godot | `idle-loop` in the file; Godot takes `-loop` off |

| New paint on every slider step | 550 ms a step in the test browser | keep the paint, change only the form: about 110 ms |

A slow device is found by itself after about 50 frames: it then gets fewer dots and a soft spot in place of shadows.

## Not good yet
Faces are the weakest part: stylised, a little stern, seams of light at the hair line. Only three moves and two outfits.
