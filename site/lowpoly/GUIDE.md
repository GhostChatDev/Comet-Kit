# Low-poly people

Game characters in flat facets, one colour to each triangle. They are our own people, made by code:
no picture is copied and nothing is downloaded.

![The 19 people of the library](../assets/lowpoly-people.png)

## Three ways to make one

- **The page** `lowpoly.html`: say who it is, or tap one in the library. It stands, walks, runs, jumps,
  strikes, dashes, gets hurt and wins. Change hat, what is in the hand, clothes and hair. Save a GLB
  or a picture.
- **Your AI**: the tool `make_lowpoly` with `words` (or `who`, a name from the library) and `height` in metres.
- **A terminal**: `node studio.mjs make_lowpoly '{"words":"red witch with a sword"}'`

## Words it knows

- Who: wizard, witch, sage, monk, rogue, hunter, ninja, ronin or samurai, knight or guard, ranger or
  archer, soldier, rune mage, fighter, elf, swordsman, sellsword, navigator
- Colours before a thing: `blue hat`, `white hair`, `black boots`, `green robe`. A colour on its own or
  before the person colours the clothes.
- Put on or take away: sword, staff, orbs, hat, hood, cape, scarf, mask, beard; `no hat`
- `woman`, `man`, `big`, `slim`

A word it does not know is said back as left out.

## What is in the GLB

One skin on 16 bones, a small picture of the flat colours, and 8 moves. 1 unit is 1 metre, 1.62 m to
the crown unless you say otherwise. In the library: 2129 to 3820 triangles and 388 to 655 KB a person.
Godot reads the moves that go round as `idle-loop`, `walk-loop`, `run-loop`.

## The code

A recipe in `library.mjs` says what a person wears. `make.mjs` builds it from `body.mjs`, `face.mjs`,
`hats.mjs`, `clothes.mjs` and `gear.mjs`, all on the small facet tools in `shapes.mjs`; `rig.mjs` places
the bones. The moves are Comet Kit's own (`../moves-more.js`). `words.mjs` reads words, `glb.mjs` writes the file.
A new person is one more recipe.

## Limits

- One build of body for all: a grown person, man or woman, broader or slimmer. No children, no animals.
- The faces do not move: no talking or blinking.
- Cloth follows the legs; it does not swing on its own.
- Words pick from our parts. They do not draw a new thing that we have not made.
