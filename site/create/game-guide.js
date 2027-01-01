// How a small game is written down: the list an AI makes first, and for copy and paste the whole recipe with the guides of the makers it needs.
import { toolOf } from "../tools-list.js";
import { MOST_THINGS, ROLES, STYLES, toolsFor, WHEN, WORLD } from "./game-rules.js";

const list = (o) => Object.entries(o).map(([k, v]) => `  ${k}: ${v}`).join("\n");
const able = (id) => `  ${id}: ${toolOf(id).for}`;
/** What both ways of writing it need to know. */
export const LIST = `- style, one for the whole game:
${Object.entries(STYLES).map(([k, { says }]) => `  ${k}: ${says}; people are made by "${toolsFor("player", k).join('" or "')}"`).join("\n")}
  Say low when nothing was said about the look.
- colours: 5 to 8 that go together, with the mood of the game. Every thing uses them, so that all of it looks made by one hand. ground: the colour of the grass, sand or snow.
- role:
${list(ROLES)}
  Exactly one player when somebody is to walk; at most one sky and one music.
- tool: sky is made by "background", music by "song", sound by "sound"; a player or a person by the tool of the style; an animal by "thing"; a thing by "house" when it is in its list, else by "thing". What they can:
${["person", "hero", "house", "thing", "background", "song", "sound"].map(able).join("\n")}
- tall: the height in metres as it is in the world: a barn 6, a cow 1.5, a cart 1.3, a hen 0.4, a tree 5. Leave it out for people.
- at: [metres to the right, metres to the front] from the middle, at most ${WORLD} away; leave it out and a good free spot is found. The player begins at [0, 4] and looks at the world from the front; big things belong behind (negative). turn: degrees.
- when, only for a sound: ${WHEN.join(", ")}.
- At most ${MOST_THINGS} things. Only what was asked for, and when the wish is short two or three more that belong to it.
- An animal has no moving legs: it hops. There are no points to win, no enemies and no words on the screen; if the wish is about that, make its world and say so in the name of a line.`;

const from = async (id) => { const { guideOf } = await import("./makers.js"); return `### Recipes of the tool "${id}"\n${(await guideOf(id)).text}`; };
export const guide = async () => `You plan a small 3D game for Godot and write the recipe of every thing in it. Reply with JSON only.

{"kind": "game", "name": "Small farm", "style": "low", "colours": ["#a8483c", "#e8d9b8", "#5f7f4a", "#8a5a35", "#e0aa2c"], "ground": "#7ea65a", "things": [
 {"name": "farmer", "role": "player", "tool": "person", "recipe": {"kind": "person", ...}},
 {"name": "barn", "role": "thing", "tool": "thing", "tall": 6, "at": [-6, -9], "turn": 20, "recipe": {"name": "barn", "size": [...], ...}},
 {"name": "sky", "role": "sky", "tool": "background", "recipe": {"kind": "background", "scene": "meadow", "mood": "sunset"}},
 {"name": "song", "role": "music", "tool": "song", "recipe": {"kind": "music", ..., "loop": true}}]}

${LIST}

The recipe of each thing is that of its tool. "look" of a house is "low" in the style low and "toy" in the style toy. The guides:

${(await Promise.all(["person", "house", "thing", "background", "song"].map(from))).join("\n\n")}

For the style toy a person is made by the tool "hero": {"kind": "hero", "words": "farmer with a straw hat", "look": "blocks"}. A sound: {"kind": "coin", "length": 0.5} or sword, door, steps and others.`;
