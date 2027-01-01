# Bones

One skeleton, four moves and cloth that swings, for every person we make. Nothing here draws: it gives bones and turns, ready for a file.

| File | What it does |
|---|---|
| `skeleton.mjs` | `skeleton(frame, { chains })`: the 37 bones of our people (`site/facet/hero.js`) in their order, and behind them the chains for cloth. `skirtChains()` hangs chains round a body, `clothShares()` gives every place on the cloth its shares (at most four bones, adding up to one) |
| `moves.mjs` | `movesFor(frame, { bones, chains, armsOut })`: **stand** and **walk** go round, **strike** and **hit** (he takes a blow on the chest) are done once and end exactly in the stand. Stand, walk and strike are those of `site/smooth/sculpt/person-moves.js`; the hit is drawn here as key poses |
| `swing.mjs` | cloth with weight: each chain falls, lags behind, feels the air, is carried along by the legs inside it, keeps its length and stays outside the legs. The sums run once, when the file is made |
| `check.mjs`, `world.mjs` | the measures, and where every bone stands in a picture of a move |

```js
import { skeleton, skirtChains, clothShares } from "./bones/skeleton.mjs";
import { movesFor } from "./bones/moves.mjs";
const chains = skirtChains({ name: "coat", angles: [-130, -50, 50, 130, 180], heights: [1, 0.8, 0.65, 0.5], at: (angle, y) => [x, y, z] });
const bones = skeleton(frame, { chains }), moves = movesFor(frame, { bones, chains, armsOut: 14 });
```
`frame` is a body of `site/facet/` (man, woman, sturdy, broad, or one changed from them). `moves` and `bones` go into `personGlb()` (`site/smooth/sculpt/skin-glb.js`).

## Measured
The worst of all four bodies, with a test coat of 7 chains (`tests/bones.test.mjs` holds them):

| | stand | walk | strike | hit |
|---|---|---|---|---|
| seconds, pictures | 3.6, 37 | 1.06, 33 | 0.72, 43 | 0.84, 33 |
| sole under or over the ground | 0 | 0 | 0 | 0 |
| standing foot against an even walk | | 16 mm | | |
| largest turn of a bone between two pictures | 0.4° | 16.5° | 29° | 22° |
| end against start | 0 | 0 | 0 | 0 |
| cloth bones inside a leg | 0 | 0 | 0 | 0 |

The walk covers 1.58 to 1.63 metres a second; `move.speed` says it for each body, so a game can move the ground to match.

## Good to know
- Names that end in `-loop` go round: Godot reads that and takes it off the name.
- `armsOut` turns the arms away from a wide coat in every move.
- `radius` in `movesFor` is how thick the legs are under the cloth; wide trousers need more. Cloth that lies closer than that in the rest pose may stay as close, so it does not puff up.
- `way: [0, 0, 1]` makes chains one flat cloth, such as an apron: legs push it forward only, and it keeps its width.
- `firm` keeps an open edge from bending where a leg pushes it. Give it to the edges only: a whole coat made firm lets the legs through.
- `over: "coat"` is for a band that lies on a cloth, such as the loose end of a belt: it swings by itself and stays outside that cloth. Hang the cloth first. `stiff: 0.07, firm: 0.15` keeps it from whipping round.
- In the walk the heel skims forward for two pictures as it comes down. That is in the walk as it was; it is not mended here.
