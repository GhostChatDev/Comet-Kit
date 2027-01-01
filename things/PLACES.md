# Places: terrain, levels and backgrounds from a recipe

One recipe makes a level (GLB) and a wide background picture (1280×720). Your AI can write it; run it with `things/place.py`.

```bash
python3 things/place.py things/farm.place.json --look toy
```

x: to the right, y: away from us (the picture looks from -y). **1 = one height of the hero.** The middle is [0, 0].

| Word | What |
|---|---|
| `ground` | `size` [wide, deep] up to 40; `colour`; `hills` 0 to 3; `flat`: radius of the level middle where buildings stand; `seed` |
| `water` | a round pond: `at` [x, y], `radius` |
| `path` | `points` [[x, y], ...], `wide` |
| `things` | `thing`: a ready name (chair table bed lamp shelf door fence well cottage shop tree pine palm rock bush tent campfire boat snowman mushroom) or a whole thing recipe (see GUIDE.md); `at` [x, y]; `turn` degrees; `size` |
| `scatter` | `thing`, `count`, `seed`: strewn on free grass; tall things keep out of the front |
| `mood` | `day`, `sunset`, `night`, `snow`, `dream`: the light, the sky, sun or moon, clouds, far hills, and stars, snow or fireflies |
| `sky` | two colours (above and low), if the mood's own should not be used |

Looks: `toy`, `low`, `smooth`, `blocks`, `clay`, `candy`, `felt`, `anime`, `paint`, `crayon`, `paper`, `pixel`. `--mood night` overrides the recipe.

## Writing a good one

1. Put the big things behind the middle (y from 0 to 2), small ones in front.
2. Keep `flat` large enough that buildings do not sit on a slope.
3. Check the picture: nothing important hidden, water and path seen.

## Limits

- Toy places are heavy (the farm yard: about 255,000 triangles). Use `low` for phones.
- The farm and the snow village were opened in Godot 4.7.2. The model carries no light: the mood is only in the picture. Things in a place stand still: no moves.
- One round pond, one path; no caves, cliffs or indoor rooms yet.

Five sample places: `things/samples/` (beach, forest camp, snow village, mushroom glade, night market).
