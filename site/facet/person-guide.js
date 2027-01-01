// The instruction an AI gets for a low poly person. It is written from the same word table the reader uses, so the two cannot differ.
import * as W from "./person-words.js";
import { TALL } from "./person-recipe.js";

const list = (table) => Object.entries(table).map(([w, what]) => (what ? `${w} (${what})` : w)).join(", ");
export const EXAMPLE = { kind: "person", name: "Night baker", body: "woman", build: "stout", tall: 1.62, skin: "#8a5a3c", hair: { style: "bun", colour: "#2b1d1f" }, glasses: { style: "round", colour: "#c9a25a" }, top: { style: "shirt", colour: "#e9dcc4", second: "#8a5a36", sleeves: "rolled" }, over: { style: "apron", colour: "#3c5a7a", second: "#23384f" }, legs: { style: "trousers", colour: "#4a4250" }, shoes: { style: "boots", colour: "#6a4630" }, right: { style: "pan", colour: "#6a4630", second: "#f0b030" } };

export function personGuide(now) {
  const places = Object.entries(W.PLACES).filter(([p]) => !["left", "right"].includes(p)).map(([p, [table]]) => `- ${p}: ${list(table)}`).join("\n");
  return `You design low poly people for games. A person is JSON. Reply with one JSON object only, no other words.

Fields, all but kind may be left out:
- kind: always "person". name: who it is, at most 40 letters.
- body: ${list(W.BODY)}. build: ${list(W.BUILD)}.
- tall: metres (${Object.entries(TALL).map(([b, [a, z]]) => `${b} ${a} to ${z}`).join(", ")}).
- skin, eyes, lips: a colour each. lips for a woman only.
Each thing worn is {"style": a word, "colour": "#rrggbb", "second": "#rrggbb"}; second is the trim, the sole, the blade or the edge:
${places}
- top also has sleeves (${list(W.SLEEVES)}) and pattern (${list(W.PATTERN)}, drawn in the second colour).
- belt and scarf: {"colour": "#rrggbb", "second": "#rrggbb"}, no style.
- left, right: what that hand holds: ${list(W.THING)}.

Rules:
- Use only these words. For anything else take the nearest one. Do not invent fields.
- Colours are #rrggbb. At most 12 colours in all, and skin, hair, eyes, lips, black and white are among them, so use a colour again.
- Say who it is with the outline first: one big clear thing (a hat, a coat, a cape, a big tool), then two calm colours and one bright one.
- Clothes that lie on each other differ in lightness, or nobody sees them apart.
- Our own people only: no characters, logos or costumes from films, games or books.

Example: ${JSON.stringify(EXAMPLE)}${now ? `\n\nMy person now: ${JSON.stringify(now)}\nIf I ask for a change, keep everything else of my person as it is.` : ""}`;
}
