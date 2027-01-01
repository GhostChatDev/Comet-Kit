# Pixel people: where the work stands

The owner's look: hand-finished pixel art, 192 pixels tall, 64 colours, dark outline in the figure's own colour.
Made from our own low-poly models (`site/facet/`, 37 bones). The owner's own pictures are private: they never go into this project.

## Make them
Needs `numpy`, `pillow` and Playwright (`NODE_PATH` points at it when it is not installed here).

    python3 tools/sprites/make.py --out pixel/people/sprites-new            everybody, both sheets
    python3 tools/sprites/make.py knight bard --sheet more --out FOLDER     two people, one sheet

- `<name>.png` + `.json`: stand 6 (one is a blink), walk 8, strike 8 pictures, in eight directions.
- `<name>_more.png` + `.json`: run 8, jump 8, hurt 4, fall 8, cheer 8, action 8 (each job its own).
- In each row `ticks` says how many steps of 1/60 s every picture stands, `hit` which picture strikes, `stride` how many px he goes in one
  round. `sheet_sprite.gd` plays the ticks; `pace(view, clip)` is the speed at which no foot slides.
- `index.json` is the list for the Sprite Studio (`site/sprite-studio.html`). `parts` in each JSON names the tones of every colour, and under `places` which numbers of the picture's colour list are that colour on the head, the body, the feet and so on: one colour stands in the list once for every place. Eyes, sparks and the sweep of a blade belong to nobody. What each person wears, with these names, stands in `site/create/cast-wears.js`: look at it again after a change to a body or to `placeOf`.

## How it works
1. The browser draws facts, not pictures: for each spot its colour's number, light, openness, depth, and whether it is a finger.
2. `dots.py` takes the tone from a fixed ladder for that colour, so nothing speckles; it draws the lines and drops loose seams.
3. `face.py` draws the eyes, brows and mouth dot by dot. Who has no skin (the robot) keeps the face of the model.
4. `joints.js` bends the skin as a whole, so a knee or elbow keeps its thickness, and adds kneecaps, elbows, shoulders that rise,
   wrists that turn along the forearm and toes that stay down. The feet are set on the ground in every picture.
5. `moves.js` keeps arms human: the elbow is a hinge, `settle` swings it round until the wrist is easy and the body is free,
   and `softly` takes the jerk out of an action. `tests/sprite_joints.test.mjs` measures all of it for every person in every move,
   and that the planes cut for bending leave no crack.
6. Movement as real bodies do it (checked beside the CC0 clips of GhostChatDev/mesh2motion-app; none of them is in here): the hips go over
   the leg that carries (`SHIFT`), the free side drops, shoulders turn against the hips, a standing foot goes back at one speed. In a blow
   feet and hips go first, then the chest, the hand last (`AHEAD`); the back foot stays on its spot; he settles once (`ring`).
7. Time is not cut into equal parts (`clips.js`, `beatsOf` in `actions.js`): a held wind-up, two steps of snap, the hit stands, home.
   Heavy things take longer (`HEAVY`, `QUICK`).
8. `cloth.js`: skirts, tunics and coats are pushed out over a leg that would come through; pockets and trim go along.
9. `bow.js`: the hunter's string bends at the fingers and an arrow lies on it until he lets go; then it flies. `egg.js`: the egg leaves the chef's pan and falls back in.
10. `cuts.js`: who has a sword, hammer or axe cuts with it: up over the shoulder, held, through in two steps, straight arm at the hit, on to the other hip. A staff is pushed. `smear.py` brushes the way of the blade
    for the quick picture and the hit, as loose strokes that are thin at their tail, leaves it out where the blow is seen end-on, and lets sparks fly for iron on iron.
    Who has a staff, a spear or a fork walks with it: its foot stands on the ground while he goes past (`walkWith`).
11. In `dots.py` a line between two things is dark, a line inside one colour is that colour's deep shade, and `calm` takes out crumbs of shade.
    The outline is thin and coloured on the lit side, dark in the shade. Shade, body and light are large shapes (`STEPS`), and skin and cloth are lit as round forms, steel and wood with edges (`rounded` in `body.js`).
12. `ground.js`: who falls lets go of what he holds, it comes to lie beside him, and a cape spreads on the ground. The knees give first, then he sits, the back and the head come down, the legs bounce once.
13. `heads.js`: a hood leaves the face to be seen from the side; long hair has no gaps.
14. Every blow is a small comet: a tail in the colour of its hero (`comet` in `people.json`) that runs from deep to white hot, and a star that bursts where it lands. A fist or a point goes straight and has three lines (`rush` in `smear.py`).
15. `cuts.js` has five ways to strike: CUT, CHOP (viking), STAB (rogue, both daggers), PUSH (staff, spear, fork) and PUNCH (everyone with nothing to cut with). `work.js`: the anvil of the smith and the post of the builder; `landing` brings the hammer down on its spot.

## A new person
A model in `site/facet/`, then a line in `tools/sprites/people.json` (model, eye colour, glasses). A job of its own is a row of key poses
in `actions.js`; without one the person waves. Two hands on a long handle: `SECOND`; a strike with the point: `PUSH`, all in `cuts.js`.

## Still open
- The shading on some clothes still looks computed, and many people stand in the same way.
- The fall could land harder, and the hunter hardly bends when he draws the bow.
