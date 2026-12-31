# Low-poly people

Game characters in bold flat facets, one colour to each triangle. Shapes are few and large. They are our own people, made by code:
no picture is copied and nothing is downloaded.

![The people of the library](../assets/lowpoly-people.png)

The look: flat faces, corners nudged so they look hand-made, three shades to a colour strewn over the
faces, five simple shapes (stacked rings, tubes, boxes with cut corners, flat sheets, rough balls),
and a warm sun in front, a blue one behind and a soft shadow.

## Three ways to make one

- **The page** `lowpoly.html`: say who it is, or tap one in the library. It stands, walks, runs, jumps,
  strikes, dashes, gets hurt and wins; whoever has a shield can block. Change hat, what is in the hand, clothes and hair. Save a GLB
  or a picture.
- **Your AI**: the tool `make_lowpoly` with `words` (or `who`, a name from the library) and `height` in metres.
- **A terminal**: `node studio.mjs make_lowpoly '{"words":"red witch with a sword"}'`

## Words it knows

- Who: wizard, witch, sage, monk, rogue, hunter, ninja, ronin or samurai, knight or guard, ranger or
  archer, soldier, rune mage, fighter, elf, swordsman, sellsword, navigator, viking
- Colours before a thing: `blue hat`, `white hair`, `black boots`, `green robe`. A colour on its own or
  before the person colours the clothes.
- Put on or take away: sword, staff, orbs, hat, hood, cape, scarf, mask, beard; `no hat`
- `woman`, `man`, `big`, `slim`

A word it does not know is said back as left out.

## What is in the GLB

One skin on 18 to 22 bones, a small picture of the flat colours, and 8 moves (9 with a shield: `block`). 1 unit is 1 metre,
1.62 m to the crown unless you say otherwise. In the library: 1935 to 3819 triangles and 400 to 743 KB
a person. Godot reads the moves that go round as `idle-loop`, `walk-loop`, `run-loop`. A game that moves
the person itself can use 1.51 m a second for the walk and 2.89 for the run.

## How they move

The moves are their own: drawn key poses and a few curves. The body leads and the head follows, the
toes roll, the weight shifts. Capes, coat tails and long hair hang on their own bones and are moved by
a damped spring, so they stream back in a run, fly up in a fall and swing on after a turn. The strike
follows what is in the hand: a sword cuts, a staff or orbs cast a spell, empty hands punch. A staff
stays upright: the wrist's angle is solved from the arm above it.

## The code

A recipe in `library.mjs` says what a person wears. `make.mjs` builds it from `body.mjs`, `face.mjs`,
`hats.mjs`, `clothes.mjs`, `gear.mjs`, `viking.mjs` (beards, fur, shield, studs) and `details.mjs`
(scabbard, quiver), all on the small facet tools
in `shapes.mjs`, where large rings are made uneven and the triangles zigzag; `rig.mjs` places the bones. `moves.mjs` (idle, walk, run),
`acts.mjs` (the others) and `swing.mjs` (cloth) move them. `words.mjs` reads words, `glb.mjs` writes
the file. A new person is one more recipe.

## Limits

- One build of body for all: a grown person, man or woman, broader or slimmer. No children, no animals.
- The faces do not move: no talking or blinking.
- Cloth is a spring, not real cloth: in a deep crouch a leg or a staff can pass through a coat or cape.
- Words pick from our parts. They do not draw a new thing that we have not made.
