# The game sample

`site/sample.html` is one small fight in a plain gray room: a hero from the hero maker and one foe.
If you made a hero on the Hero maker page, that hero fights here.

## Change a move and see it

1. Open `site/sample-moves.js`. Time is in steps (60 steps are one second). Reach and height are in
   hero body heights: a reach of 1 is one hero tall.
2. Change a number. For a slower, clearer foe, make `windup` of `swing` bigger.
3. Build the pages and serve them:

       python3 tools/make_site.py
       python3 -m http.server -d dist/site 8000

4. Open http://localhost:8000/sample.html and reload after each change. The **Slow** switch shows
   each part of a move.
5. Run `node --test tests/sample_*.test.mjs`. If it fails, your numbers broke a promise of the
   fight: for example, pressing one button again and again now wins.

| Number | What it does |
|---|---|
| `windup` | steps before the strike can land; the warning time |
| `active` | steps in which it can land |
| `recover` | steps after it, when you cannot do anything else |
| `reach` | how far it lands; farther than this is a miss |
| `damage` | health it takes |
| `height` | where the flash appears |

`GUARD.open` is how long one press guards. `GUARD.rest` is how long until a press works again;
pressing during the rest starts it again.

## Where the rest is

| File | One job |
|---|---|
| `site/sample-rules.js` | the rules, without a page: decides miss, hit or block |
| `site/sample-poses.js` | where the arms and body are in each pose |
| `site/sample-tween.js` | how one pose flows into the next, counted in the fight's steps |
| `site/sample-camera.js` | frames the two fighters |
| `site/sample-view.js` | draws the room and the fighters |
| `site/sample-worker.js` | makes the fighters' pictures in the background |
| `site/sample-fx.js` | what you see at contact (`LOOKS`) |
| `site/sample-sounds.js` | what you hear: kit sound recipes in layers (`SOUNDS`) |
| `site/sample-input.js`, `sample-player.js`, `sample.js` | buttons and keys, playing sound, the page |
