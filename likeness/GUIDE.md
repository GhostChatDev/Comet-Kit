# A figure after a picture

The picture is the plan, not the clay: nothing of it is turned into a shape, and nothing of it is laid over the figure. An eye looks at it
and fills in a form; code checks the form, dresses one of our ready bodies (`site/facet/`), paints it with our brush and measures the result.

![The wanderer from eight sides](../docs/likeness/wanderer-eight.jpg)

| Step | File | What it does |
|---|---|---|
| 1. The form | `figures/wanderer.json`, `form.mjs` | build, measures, face, hair, beard, every piece of clothing from the inside out. What nobody can see is a `guess`. `checkForm()` names mistakes, guesses and what the wardrobe lacks |
| 2. The pieces | `fit.mjs`, `bodies.mjs`, `pieces-*.mjs`, `wardrobe.mjs` | each piece looks out along rays, measures what is worn below it and lies over it. So it fits every body (man, woman, sturdy, broad), has thickness and a closed back |
| 3. The paint | `paint.js`, `paint-planes.js`, `paint-face.js`, `atlas.mjs`, `draw.js` | our brush from `painted/people/`: calm areas, the planes' tones, folds, last the fine lines |
| 4. The comparison | `compare.mjs`, `figures/wanderer.goal.json` | outline, proportions and the colour of 22 parts, 0 to 100, and the worst part by name. The goal is a table of numbers; the picture is its owner's and is not here |

`node tools/likeness.cjs OUT_FOLDER wanderer` draws the front, eight sides and the face, and prints the score (needs Playwright). A third word
(`man`, `woman`, `broad`) puts his clothes on another body. Tests: `tests/likeness_*.test.mjs`.

## The rounds
![All rounds](../docs/likeness/wanderer-rounds.jpg)

| | score | outline | proportions | colour | mended |
|---|---|---|---|---|---|
| start | 78.7 | 81.4 | 81 | 74.8 |  |
| 1 | 84.3 | 88.4 | 87.7 | 78.5 | beard off the ears, shoulders, waist, longer arms |
| 2 | 86.8 | 92.2 | 93 | 78.4 | shoulders lower, shins, hem; the spot where the chest's colour is read was moved off the collar |
| 3 | 88.6 | 93.1 | 93.9 | 81.6 | boots, straps, ears, hidden skin taken away |
| 4 | 88.8 | 93.7 | 94.5 | 80.9 | caps, wraps |
| 5 | 87.6 | 93.6 | 95.2 | 77.7 | waist, soft shade; looks better, scores lower: a thumb lay where the picture has the glove |
| 6 | 88.9 | 92.7 | 94.8 | 82.2 | hands turned, calmer brows; the hips swelled |
| 7 | 91.1 | 95.7 | 95.7 | 84.2 | hips and chest narrower |
| 8 | 90.4 | 95.9 | 95.7 | 82.2 | boots in clean planes; the belt's ends stuck out |
| 9 | 91.4 | 95.9 | 96 | 84.6 | belt ends, a seat for the trousers, light from the front, collar |
| 10 | 91.6 | 95.9 | 96 | 85.2 | the coat in clear planes of light and dark (`paint-planes.js`) |

Light and dark in the coat, as a share of the picture's: sleeves from 61% to 100%, skirt from 71% to 94%, chest from 78% to 85%.
In round 10 the measure itself was mended: white paper beside a sleeve had been read as its light, and the collar's spot lay half on skin. All rounds above are scored again with the mended measure.

## Learned
- A cloth that takes the largest reach of its neighbourhood grows fat. Lay each corner on what it sees itself, then lift only where something comes through.
- A field of cloth is two planes, and it can be cut two ways: both must lie over what is below.
- Look from eight sides in every round. The front view hid a strip of bare hip.
- Light and dark belong in an order, not in random squares: light where a form faces front or back, dark where it turns away, bands at shoulder, belt and hem.
- Judge light and dark over a whole area. A small spot can lie inside one plane.
- His own measures (`figure` in the form) belong to his body only.

## Not done
No bones, moves or GLB yet: that is part B, on the bones of `bones/`. Every point already has its shares of our 37 bones. The pose in the pictures is only for looking.
