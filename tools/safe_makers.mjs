// Step 2 Safe ground: hash sound/music templates, and test each maker on
// `strange_inputs_per_maker` DIFFERENT broken inputs (a wrong value changed in a
// different field each time) that must be refused before heavy work, plus one
// good recipe per maker. The number of different inputs per maker is printed and
// counted by tests/test_safe_ground.py.
import fs from "node:fs";
import crypto from "node:crypto";
import os from "node:os";
import path from "node:path";
import { TEMPLATES } from "../audio/templates.mjs";
import { render } from "../audio/render.mjs";
import { runToolDirect } from "../mcp/tools.mjs";

const LIMITS = JSON.parse(fs.readFileSync(new URL("../tests/limits.json", import.meta.url), "utf8"));
const COUNT = LIMITS.strange_inputs_per_maker || 300;
const LIMIT_MS = Number(process.env.COMET_SAFE_LIMIT_MS) > 0 ? Number(process.env.COMET_SAFE_LIMIT_MS) : (LIMITS.strange_timeout_seconds || 5) * 1000;
const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "comet-safe-"));
const ctx = { outDir, counter: 0 };

/** Song styles the golden list must cover with a looping song each. */
export const MUSIC_STYLES = ["synthwave", "outrun", "dreamwave", "chiptune"];
/** The short looping song used for golden.json, one per style. */
export const loopRecipe = (style) => ({ kind: "music", style, mood: "dark", tempo: 104, length: 8, loop: true, seed: 7 });

if (process.argv.includes("--hashes")) {
  const out = {};
  for (const t of TEMPLATES) {
    const r = render(t.recipe);
    if (!r.ok) throw new Error(`${t.id}: ${r.error}`);
    out[`sound:${t.id}`] = { sha256: crypto.createHash("sha256").update(r.wav).digest("hex"), bytes: r.wav.length };
  }
  console.log(JSON.stringify(out));
  process.exit(0);
}

const barn = JSON.parse(fs.readFileSync(new URL("../templates/barn/recipe.json", import.meta.url), "utf8"));
const cube = { name: "cube", size: [8, 8, 8], palette: { red: "#b5402f" }, parts: [{ name: "b", shape: "box", at: [1, 1, 1], size: [6, 6, 6], colour: "red" }] };

/** One broken 3D recipe per index: the wrong value carries the index, so all differ. */
function bad3d(i) {
  if (i % 23 === 22) return { recipe: [[null, i], [5, i], [`str${i}`], [i]][(i / 23) % 4 | 0] };
  const r = structuredClone(barn);
  const k = i % 8;
  if (k === 0) r.size = [65 + i, 4, 4];
  else if (k === 1) r.parts[0].shape = `nope${i}`;
  else if (k === 2) r.name = `bad name ${i}`;
  else if (k === 3) r.parts[0].at = [1000 + i, 0, 0];
  else if (k === 4) r.parts[0].size = [0, 2, 2 + i];
  else if (k === 5) r.palette = { red: `nope${i}` };
  else if (k === 6) r.parts[0].colour = `no-such-colour-${i}`;
  else r.parts[0].noise = 0.3 + i / 1000;
  return { recipe: r };
}

const badGen = {
  make_3d: (i) => (i % 29 === 28 ? { recipe: structuredClone(barn), heightCm: 31 + i } : bad3d(i)),
  make_sprite: (i) => bad3d(i),
  make_sheet: (i) => { const a = bad3d(i); return a.recipe ? { ...a, directions: i + 3 } : { recipe: cube, directions: i + 3 }; },
  make_sound: (i) => {
    const k = i % 5;
    if (k === 0) return { recipe: { kind: "sword", seed: 7, length: -(1 + i) } };
    if (k === 1) return { recipe: { kind: "sword", seed: 7, swing: 2 + i } };
    if (k === 2) return { recipe: { kind: `nope${i}`, seed: 7 } };
    if (k === 3) return { recipe: { kind: "sword", seed: 7, variations: 64 + i } };
    return { recipe: { kind: "sword", seed: 7, sampleRate: 44100 + i } };
  },
  make_song: (i) => {
    const k = i % 5;
    const base = { kind: "music", style: "synthwave", mood: "dark", tempo: 104, length: 8, seed: 7 };
    if (k === 0) return { recipe: { ...base, length: 46 + i } };
    if (k === 1) return { recipe: { ...base, tempo: 500 + i } };
    if (k === 2) return { recipe: { ...base, style: `nope${i}` } };
    if (k === 3) return { recipe: { ...base, mood: `nope${i}` } };
    return { recipe: { ...base, seed: -1 - i } };
  },
  make_part: (i) => {
    const k = i % 5;
    const ring = (patch) => ({ recipe: { kind: "part", name: `ring${i}`, parts: [{ name: "ring", shape: "tube", d: 12, inner: 5.5, h: 8, ...patch }] } });
    if (k === 0) return { recipe: { kind: "part", name: `ring${i}`, parts: [{ name: "ring", shape: "tube", d: -(1 + i), inner: 1, h: 8 }] } };
    if (k === 1) return ring({ inner: 12 + i });
    if (k === 2) return { recipe: { kind: "part", name: `bad name ${i}`, parts: [{ name: "ring", shape: "tube", d: 12, inner: 5.5, h: 8 }] } };
    if (k === 3) return { recipe: { kind: "part", name: `ring${i}`, parts: [{ name: "ring", shape: `nope${i}`, d: 12, h: 8 }] } };
    return { recipe: { kind: "part", name: `ring${i}`, material: `nope${i}`, parts: [{ name: "ring", shape: "tube", d: 12, inner: 5.5, h: 8 }] } };
  },
  make_pixel: (i) => {
    const k = i % 5;
    const gem = (patch) => ({ recipe: { kind: "pixel", name: `gem${i}`, size: [8, 8], parts: [{ name: "a", shape: "ellipse", at: [1, 1], size: [6, 6], colour: "#3f6fa8", ...patch }] } });
    if (k === 0) return { recipe: { kind: "pixel", name: `gem${i}`, size: [129 + i, 8], parts: [{ name: "a", shape: "ellipse", at: [1, 1], size: [6, 6], colour: "#3f6fa8" }] } };
    if (k === 1) return gem({ at: [600 + i, 0] });
    if (k === 2) return { recipe: { kind: "pixel", name: `bad name ${i}`, size: [8, 8], parts: [{ name: "a", shape: "ellipse", at: [1, 1], size: [6, 6], colour: "#3f6fa8" }] } };
    if (k === 3) return gem({ shape: `nope${i}` });
    return gem({ colour: `not-a-colour-${i}` });
  },
  make_pack: (i) => {
    const k = i % 5;
    if (k < 3) return { name: `pack${i}`, recipes: Array.from({ length: 31 + i }, () => ({ kind: "coin" })) };
    if (k === 3) return { name: `pack${i}`, recipes: [{ kind: `nope${i}` }] };
    return { name: `pack${i}`, recipes: { bad: i } };
  },
};
const good = {
  make_3d: { recipe: cube },
  make_sprite: { recipe: cube },
  make_sheet: { recipe: cube },
  make_sound: { recipe: { kind: "sword", seed: 7 } },
  make_song: { recipe: { kind: "music", tempo: 104, length: 4, seed: 7 } },
  make_part: { recipe: { kind: "part", name: "ring", parts: [{ name: "ring", shape: "tube", d: 12, inner: 5.5, h: 8 }] } },
  make_pixel: { recipe: { kind: "pixel", name: "gem", size: [8, 8], parts: [{ name: "a", shape: "ellipse", at: [1, 1], size: [6, 6], colour: "#3f6fa8" }] } },
  make_pack: { recipes: [{ kind: "sword", seed: 1 }] },
};

async function timedCall(name, args) {
  const t0 = Date.now();
  let timer;
  try {
    const r = await Promise.race([
      runToolDirect(name, args, ctx),
      new Promise((_, rej) => { timer = setTimeout(() => rej(new Error(`exceeded ${LIMIT_MS} ms`)), LIMIT_MS); }),
    ]);
    return { ms: Date.now() - t0, res: r };
  } finally { clearTimeout(timer); }
}

const problems = [];
const distinctCounts = {};
const measured = { slowest_call_ms: 0, slowest_maker_total_ms: 0, largest_file_bytes: 0, file_count: 0 };
for (const [maker, gen] of Object.entries(badGen)) {
  const t0 = Date.now();
  const seen = new Set();
  let maxMs = 0;
  for (let i = 0; i < COUNT; i++) {
    const args = gen(i);
    seen.add(JSON.stringify(args));
    try {
      const { ms, res } = await timedCall(maker, args);
      maxMs = Math.max(maxMs, ms);
      // Wall-clock elapsed time also catches a slow synchronous block that starved setTimeout.
      if (ms > LIMIT_MS) { problems.push(`${maker} #${i}: bad input took ${ms} ms (limit ${LIMIT_MS} ms)`); break; }
      const txt = (res.content || []).map((c) => c.text).filter(Boolean).join(" ");
      const nSent = (txt.match(/[.!?](?:\s|$)/g) || []).length;
      if (!res.isError) { problems.push(`${maker} #${i}: bad recipe was NOT refused`); break; }
      if (nSent !== 1 || !txt.endsWith(".") || txt.length > 400) { problems.push(`${maker} #${i}: not one helpful sentence: ${txt.slice(0, 100)}`); break; }
    } catch (e) { problems.push(`${maker} #${i}: ${e.message}`); break; }
  }
  distinctCounts[maker] = seen.size;
  if (seen.size < COUNT) problems.push(`${maker}: only ${seen.size} different bad inputs, need ${COUNT}`);
  try {
    const { ms, res } = await timedCall(maker, good[maker]);
    measured.slowest_call_ms = Math.max(measured.slowest_call_ms, ms);
    if (res.isError) problems.push(`${maker}: good recipe failed (${res.content?.[0]?.text || ""})`);
    if (ms > LIMIT_MS) problems.push(`${maker}: good recipe took ${ms} ms (limit ${LIMIT_MS} ms)`);
    if (Date.now() - t0 > COUNT * LIMIT_MS) problems.push(`${maker}: strange run too slow`);
    measured.slowest_maker_total_ms = Math.max(measured.slowest_maker_total_ms, Date.now() - t0);
    console.log(`${maker}: ${seen.size} different bad inputs (max ${maxMs} ms), good recipe ${ms} ms ${res.isError ? "FAIL" : "ok"}`);
  } catch (e) { problems.push(`${maker}: good recipe ${e.message}`); }
}
// Measured sizes of the files this run really made, so a test can check them
// against tests/limits.json instead of only reading the numbers there.
for (const dir of fs.readdirSync(outDir, { recursive: true })) {
  const p = path.join(outDir, String(dir));
  let st;
  try { st = fs.statSync(p); } catch { continue; }
  if (!st.isFile()) continue;
  measured.file_count += 1;
  measured.largest_file_bytes = Math.max(measured.largest_file_bytes, st.size);
  if (st.size > LIMITS.max_file_bytes) problems.push(`made file ${p} is ${st.size} bytes, over the limit ${LIMITS.max_file_bytes}`);
}
console.log(`MEASURED: ${JSON.stringify(measured)}`);
fs.rmSync(outDir, { recursive: true, force: true });
console.log(`DISTINCT: ${JSON.stringify(distinctCounts)}`);
if (problems.length) { console.error(problems.slice(0, 10).join("\n")); process.exit(1); }
console.log(`STRANGE INPUTS: PASS (${COUNT} different inputs per maker, one sentence, <=${LIMIT_MS / 1000}s, one good recipe each)`);
