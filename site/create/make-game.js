// The door to a small game: every thing of the list goes through its own door, then all of them stand in one world. What is measured is the finished files and the project that holds them.
import { gameFiles, gameZip, loose } from "./game-pack.js";
import { coloursIn, inColours, inStyle, readGame, SOLID } from "./game-rules.js";
import { clashes, layOut, RINGS } from "./game-world.js";
import { progress } from "./kit.js";
import { sizeOf, worldOf } from "./solid-facts.js";
import { fileName } from "../plain-name.js";

const inNode = typeof document === "undefined" && typeof process !== "undefined", WALK = 1.3, tidy = (v, n = 2) => Number(v.toFixed(n)), low = (v) => String(v).toLowerCase(), plain = (v) => fileName(v);
const kept = new Map(); // what was made, by its recipe: when one thing of a game changes, the others need not be made again
async function made(tool, recipe, plan) {
  const key = JSON.stringify([tool, recipe, plan ?? []]);
  if (kept.has(key)) return kept.get(key);
  const { makeAndMeasure } = await import("./makers.js"), got = await makeAndMeasure(tool, recipe, plan);
  if (got.problem) return got; // never kept: a file that did not load may load the next time
  kept.set(key, got); if (kept.size > 40) kept.delete(kept.keys().next().value);
  return got;
}
/** Whoever is steered can jump, also when the recipe forgot it: the jump of a low poly person is one of its further moves. */
const steered = ({ role, tool, recipe }) => (role === "player" && tool === "person" && !recipe.moves?.includes?.("jump") ? { ...recipe, moves: [...(Array.isArray(recipe.moves) ? recipe.moves : []), "jump"] } : recipe);
const fileFrom = async (got, kind) => { const [, data] = got.files[kind] ?? []; const own = typeof data === "function" ? await data() : data; return typeof own === "string" ? new TextEncoder().encode(own) : own; };
/** The colour of the sky at its upper rim, for what lies above the picture. */
function topOf({ data, width }) { const sum = [0, 0, 0]; for (let x = 0; x < width; x += 1) for (let k = 0; k < 3; k += 1) sum[k] += data[x * 4 + k]; return `#${sum.map((v) => Math.round(v / width).toString(16).padStart(2, "0")).join("")}`; }

export async function make(given) {
  const read = readGame(given); if (read.problem) return read;
  const { game, warnings } = read, parts = [], lost = game.missing.map(({ name, why }) => ({ name: String(name).slice(0, 40), why: String(why ?? "").slice(0, 200) }));
  for (const [i, one] of game.things.entries()) {
    progress.say(`Making ${i + 1} of ${game.things.length}: ${one.name}...`);
    const got = await made(one.tool, steered(one), one.plan); if (got.problem) lost.push({ name: one.name, why: got.problem }); else parts.push({ one, got });
  }
  const files = new Map(), solids = [], rings = [], sounds = [], of = new Map(parts.map((p) => [low(p.one.name), p])), file = (name, end) => { let own = `${plain(name)}.${end}`; for (let i = 2; files.has(own); i += 1) own = `${plain(name)}_${i}.${end}`; return own; };
  let music = null, song = null, mood = "day", top = "#bcd9ee", walk = null, run = null;
  for (const { one, got } of parts) {
    if (SOLID.includes(one.role)) {
      const glb = await fileFrom(got, "GLB"), size = sizeOf(worldOf(glb)), scale = one.tall ? one.tall / size.height : 1, name = file(one.name, "glb"); files.set(name, glb);
      if (one.role === "player") { const { factsOf } = await import("./moving-facts.js"), { paces } = factsOf(glb); walk = (paces.walk ?? WALK) * scale; run = (paces.run ?? paces.walk * 1.8) * scale || walk * 1.8; }
      solids.push({ name: one.name, role: one.role, at: one.at, turn: one.turn, size, scale, file: name, glb });
    } else if (one.role === "sky") {
      ({ mood } = got.facts); const all = RINGS.names.map((n) => got.show.layers.find((l) => l.name === n)).filter(Boolean); top = topOf(all[0].picture);
      for (const l of all) { const name = file(`sky_${l.name}`, "png"); files.set(name, l.bytes); rings.push({ file: name, size: [l.picture.width, l.picture.height], bytes: l.bytes }); }
    } else { const wav = await fileFrom(got, "WAV"), name = file(one.name, "wav"); files.set(name, wav); if (one.role === "music") { music = name; song = got.show; } else sounds.push({ name: one.name, file: name, when: one.when ?? "strike", wav }); }
  }
  if (!solids.length) return { problem: `nothing that can be seen was made: ${lost.map((l) => `${l.name}: ${l.why}`).join("; ") || "the list has none"}` };
  const { placed, moved } = layOut(solids), player = placed.find((p) => p.role === "player"), world = { name: game.name, ground: game.ground, mood, top, placed, rings, music, sounds, walk: walk ?? WALK, run: run ?? WALK * 2 };
  const project = gameFiles(world, files), { missing, unused } = loose(project), folder = plain(game.name), wrongIn = parts.map(({ one, got }) => [one.name, got.lines.filter((l) => l.ok === false)]).filter(([, l]) => l.length);
  const coloured = parts.filter(({ one }) => SOLID.includes(one.role)).filter(({ one, got }) => !inColours(one.tool === "house" ? Object.entries(got.facts).filter(([k]) => / colour$/.test(k)).map(([, c]) => c) : coloursIn(one.recipe), game.colours));
  const other = parts.filter(({ one }) => !inStyle(one, game.style)), count = (role) => parts.filter(({ one }) => one.role === role).length, list = (l) => l.map(({ one }) => one.name).join(", ");
  const facts = { things: parts.length, "missing things": lost.length, "things not finished": wrongIn.length, style: game.style, "things of another style": other.length, "things outside the colours": coloured.length, "things that stand in each other": clashes(placed), "files that do not fit together": missing.length + unused.length,
    animals: count("animal"), people: count("person") + count("player"), player: player?.name ?? "none", "player walks": player ? Boolean(walk && of.get(low(player.name)).got.facts.moves?.includes("walk")) : false, music: music ? true : false, mood, sky: rings.length ? of.get(low(game.things.find((t) => t.role === "sky").name)).got.facts.scene : "none", megabytes: tidy([...project.values()].reduce((n, b) => n + b.length, 0) / 1e6) };
  const notes = [...warnings, ...lost.map((l) => `${l.name} is missing: ${l.why}`), ...wrongIn.map(([name, l]) => `${name} is not finished: ${l.map((x) => x.says).join("; ")}`), ...(coloured.length ? [`not in the colours of the game: ${list(coloured)}`] : []), ...(other.length ? [`in another style: ${list(other)}`] : []), ...(moved.length ? [`moved a little, for there was no room: ${moved.join(", ")}`] : []), ...parts.flatMap(({ one, got }) => (got.warnings ?? []).map((w) => `${one.name}: ${w}`))];
  const can = player ? of.get(low(player.name)).got.facts.moves ?? [] : [], buttons = [...[["jump", "Jump"], ["strike", "Strike"]].filter(([m]) => can.includes(m)), ...(song ? [["song", "Song on or off"]] : [])];
  let said = null; // Godot is asked once, and only when a line wants to know
  const triangles = solids.reduce((n, s) => n + s.size.triangles, 0);
  return {
    facts, triangles, warnings: notes, size: `${parts.length} things, ${facts.megabytes} MB`, show: { kind: "game", world, song, first: "", ...(buttons.length ? { moves: buttons } : {}), parts: parts.map(({ one, got }) => ({ name: one.name, role: one.role, show: got.show })) },
    files: { Godot: [`${folder}-godot.zip`, () => gameZip(folder, project)], Parts: [`${folder}-parts.zip`, () => gameZip(folder, files)] },
    // "has cow" is true when a thing is named so; "cow: has tail" asks the cow itself.
    find: async (fact) => {
      if (fact === "Godot errors") { if (!inNode) return undefined; said ??= (await import("./godot-run.js")).godotSays(project); const all = (await said)?.errors; if (all?.length) notes.push(...all.slice(0, 5)); return all?.length; }
      const inside = /^(.+?): (.+)$/.exec(fact); if (inside) { const one = of.get(low(inside[1].trim())); return one && (inside[2] === "height" && SOLID.includes(one.one.role) ? tidy(placed.find((p) => p.name === one.one.name).size.height * placed.find((p) => p.name === one.one.name).scale) : one.got.find(inside[2])); }
      return fact.startsWith("has ") ? [...of.keys()].some((name) => name.includes(low(fact.slice(4)).replace(/s$/, ""))) : Object.hasOwn(facts, fact) ? facts[fact] : undefined;
    },
  };
}
export { guide } from "./game-guide.js";
export const factWords = '"has cow" (true when a thing of the list is named so: write such a line for everything that was asked for), things (how many were made), animals, people (how many), player (the name), "player walks" (true), music (true), mood (of the sky), sky (its scene), style, "cow: height" (metres, with the name of any thing), "cow: has tail" or any other fact of that thing\'s own tool after its name and a colon';
