# Anything from a sentence: which maker to use

The person says what they want. Pick the maker, write what it needs, look at the result, mend the weakest thing, make it again. Say plainly what is still weak.

| They want | Use | First |
|---|---|---|
| a person or hero that moves | `make_hero` (plain words) | `list_heroes` |
| any object: furniture, house, chest, tree, vehicle, food, weapon, prop | `make_thing` | `get_guide` kind `object` |
| terrain, a level, a village, a forest, a room's yard | `make_place` | `get_guide` kind `place` |
| a 2D background for a side-scrolling game | `make_background` | nothing |
| a 3D-looking background picture | `make_place` (its wide picture) | `get_guide` kind `place` |
| a new creature or character that `make_hero` does not know | `make_thing` with a `face`, `bones` and `moves` (simple and toy-like, not a realistic person) | `get_guide` kind `object` |
| a machine part with real millimetres | `make_part` | `get_guide` kind `part` |
| 2D pixel art: item, icon, tile, character | `make_pixel` | `get_guide` kind `pixel` |
| 4 or 8 direction sprite sheet of a 3D recipe | `make_sheet` | `get_guide` kind `thing` |
| sprite strip or 3D print (STL) of a blocky thing | `make_sprite`, `make_3d` | `get_guide` kind `thing` |
| a 3D thing from their own picture | `make_from_picture` | `get_guide` kind `photo` |
| a sound effect | `make_sound` | `list_templates` |
| music | `make_song` | `list_templates` |

These games are for children. Unless the person asks otherwise: the `toy` look, round shapes, bright friendly colours, smiling faces; nothing scary, gory or meant to hurt.

One wish with several assets ("a farm shop with a bell sound") is several calls.

Not made well, say so before trying: realistic people and faces, lifelike animals, fine detail such as fur or lace, spoken voice, video.
