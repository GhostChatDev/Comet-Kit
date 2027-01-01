# Handoff: People studio, new body and neckline

**Pull request #75 is merged into main** (merge `d0478b5`). So the main copy has the new studio **with the torn collars**.
This note is on pull request #82. Start new work from main.

## Checks
- Passed on commit `05ffbf0` (part of #75). That tests the **saved** body file, which has no scarf yet.
- The checks on pull request #82, which only adds this note, are still running.

## Saved on main
- The studio uses the free MakeHuman body, face, hair and clothes (CC0).
- 12 sliders, choices, moods, moves, Undo and Save.
- Surface detail on skin, jacket, t-shirt and jeans. Ponytail on its own two bones.
- Neck skin is smooth.
- Builder code for our own scarf: `tools/newbody_make.mjs`, `tools/newbody_neck.mjs`, `tools/newbody_edge.mjs`, and scarf colours in `site/person-kit.js`.

## Not saved, not done
- `site/assets/people/kit.glb` has **not** been rebuilt with the scarf. The saved studio still shows the torn collars.
- With the scarf built, 16 local tests pass and 1 fails (`tests/people.test.mjs`, skin under clothes):
  `ranger {"shoulders":-1}: 1 of 299 corners`.
- Browser and Godot tests were not run on the scarf body.
- The scarf look has no final score. Look at it before calling it done.
- The outfit and hair cards (`pick-*.jpg`) must be remade after the rebuild.
- Mouth slightly open in the saved body. The builder has a bigger lift, not yet looked at and scored.
- Bob hair covers one eye. Boots and sweater have no surface detail.
- `tools/newbody_make.mjs` is a bit over the 250 line guideline.
- Never tried on a real phone. Walking and punching not checked by eye.

## How to rebuild
1. Clone `github.com/kblood/CharacterCreator` (commit `e41b9b4`) to `/tmp/mh/k`.
2. `npm i --no-save meshoptimizer` and `pip install pillow`.
3. `node tools/newbody_make.mjs` (about 5 minutes: run it in the background).
4. `blender-python tools/newbody_pictures.py` only if pictures changed.
5. `node tools/people_cards.cjs`
6. `node --test tests/people*.test.mjs tests/newbody*.test.mjs tests/second_review.test.mjs`

## Outside tools
- Texel can make a 3D scarf from a picture (paid with Texel credits). The request was not approved in time, so nothing was sent.
- 3DAssets.dev did not answer when asked.

## Rules
- Never weaken a test. Never touch main. The figure is always a dressed adult.

## Prompt to paste

```text
Continue the People studio work on Comet Kit, starting from main. Pull request #75 is merged.
Read handoff.md (here or on pull request #82) and AGENTS.md first.
Goal: a clean neckline with no holes on both outfits, like the scarf in the older studio.
1. Rebuild the body with the scarf (steps in handoff.md).
2. Fix the one failing test: ranger, shoulders -1, one corner of neck skin. Fix the body, not the test.
3. Take close-ups, front and side, both outfits. Show me before you save, with an honest score.
4. Then save, remake the cards, and pass the checks.
If the scarf still looks bad after one more try, stop and show me options, including making it with my Texel tool (ask me first, it costs credits).
After that: Bob hair off the eye.
Keep answers short and in simple words.
```
