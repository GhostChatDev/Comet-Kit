// Step 2 Safe ground: hash all sound/music templates, and test each maker on
// 300 broken inputs that must be refused before heavy work plus 1 good recipe.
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

let s = 99;
const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x80000000; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const barn = JSON.parse(fs.readFileSync(new URL("../templates/barn/recipe.json", import.meta.url), "utf8"));
const cube = { name: "cube", size: [8, 8, 8], palette: { red: "#b5402f" }, parts: [{ name: "b", shape: "box", at: [1, 1, 1], size: [6, 6, 6], colour: "red" }] };

function bad3d() {
  if (rnd() < 0.12) return pick([{ recipe: null }, { recipe: 5 }, { recipe: "str" }, { recipe: [] }, { recipe: {}, path: "/tmp/x" }]);
  const r = structuredClone(barn);
  const k = Math.floor(rnd() * 8);
  if (k === 0) r.size = pick([[0, 4, 4], [65, 4, 4], [-1, 4, 4], [4], ["a", 4, 4], null]);
  else if (k === 1) r.parts = pick([[], [{}], [{ name: "x", shape: "nope", at: [0, 0, 0], size: [1, 1, 1], colour: "#fff" }], Array.from({ length: 250 }, (_, i) => ({ ...barn.parts[0], name: "p" + i }))]);
  else if (k === 2) r.name = pick(["", 1, null, "bad name with spaces!"]);
  else if (k === 3) r.parts[0].at = pick([[999, 0, 0], [-50, 0, 0], [1.5, 2, 3], null]);
  else if (k === 4) r.parts[0].size = pick([[0, 2, 2], [-1, 2, 2], [999, 2, 2], "big", null]);
  else if (k === 5) r.palette = pick([{ red: "nope" }, "red", []]);
  else if (k === 6) r.parts[0].colour = pick(["no-such-colour", 123, null]);
  else r.parts[0].shape = pick(["nope", "", 5]);
  return { recipe: r };
}

const badGen = {
  make_3d: () => { if (rnd() < 0.15) return { recipe: structuredClone(barn), heightCm: pick([0, 31, -2, "tall", NaN]) }; return bad3d(); },
  make_sprite: bad3d,
  make_sheet: () => { if (rnd() < 0.15) return { recipe: structuredClone(barn), directions: pick([3, 7, 0, -1]), scale: 2 }; return bad3d(); },
  make_sound: () => { const r = { kind: "sword", length: 1.3, seed: 7 }; const k = pick(["length", "seed", "kind", "pitch"]); if (k === "kind") r.kind = pick(["nope", "music", "", null]); else if (k === "length") r.length = pick([-5, 0, 999, NaN, "long", null]); else if (k === "seed") r.seed = pick([-1, 1e20, "x", 1.5]); else r.pitch = pick([-50, 0, 1e9, "hi"]); return { recipe: r }; },
  make_song: () => { const r = { kind: "music", tempo: 104, length: 4, seed: 7 }; const k = pick(["length", "tempo", "style", "kind"]); if (k === "length") r.length = pick([0, 2, 100, -4, "x", NaN]); else if (k === "tempo") r.tempo = pick([1, 500, 0, -9]); else if (k === "style") r.style = pick(["nope", "", 1]); else r.kind = pick(["sword", "nope", ""]); return rnd() < 0.8 ? { recipe: r } : { recipe: r, loop: "yes" }; },
  make_part: () => { const r = { kind: "part", name: "ring", parts: [{ name: "ring", shape: "tube", d: 12, inner: 5.5, h: 8 }] }; const k = Math.floor(rnd() * 5); if (k === 0) r.kind = pick(["nope", "pixel", ""]); else if (k === 1) r.name = pick(["", "x".repeat(80), null]); else if (k === 2) r.parts = pick([[], [{}], [{ name: "r", shape: "nope", d: 5, h: 5 }]]); else if (k === 3) r.parts[0].d = pick([-5, 0, 1e9, "wide"]); else r.parts[0].inner = pick([50, -1, 20]); return { recipe: r }; },
  make_pixel: () => { const r = { kind: "pixel", name: "gem", size: [8, 8], parts: [{ name: "a", shape: "ellipse", at: [1, 1], size: [6, 6], colour: "#3f6fa8" }] }; const k = Math.floor(rnd() * 5); if (k === 0) r.size = pick([[0, 8], [-1, 4], [999, 4], [4]]); else if (k === 1) r.parts = pick([[], [{}], [{ name: "a", shape: "nope", at: [0, 0], size: [2, 2], colour: "#fff" }]]); else if (k === 2) r.name = pick(["", 1, null]); else if (k === 3) r.parts[0].at = pick([[-99, -99], [1e9, 0], "bad", null]); else r.parts[0].colour = pick(["not-a-colour", 123, null]); return { recipe: r }; },
  make_pack: () => pick([{}, { recipes: [] }, { recipes: Array.from({ length: 40 }, () => barn) }, { recipes: [{ bad: 1 }] }, { name: "p", recipes: "barn" }, { recipes: [{ path: "/etc/passwd" }] }]),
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
for (const [maker, gen] of Object.entries(badGen)) {
  const t0 = Date.now();
  let maxMs = 0;
  for (let i = 0; i < COUNT; i++) {
    try {
      const { ms, res } = await timedCall(maker, gen());
      maxMs = Math.max(maxMs, ms);
      // Wall-clock elapsed time also catches a slow synchronous block that starved setTimeout.
      if (ms > LIMIT_MS) { problems.push(`${maker} #${i}: bad input took ${ms} ms (limit ${LIMIT_MS} ms)`); break; }
      const txt = (res.content || []).map((c) => c.text).filter(Boolean).join(" ");
      const nSent = (txt.match(/[.!?](?:\s|$)/g) || []).length;
      if (!res.isError) { problems.push(`${maker} #${i}: bad recipe was NOT refused`); break; }
      if (nSent !== 1 || !txt.endsWith(".") || txt.length > 400) { problems.push(`${maker} #${i}: not one helpful sentence: ${txt.slice(0, 100)}`); break; }
    } catch (e) { problems.push(`${maker} #${i}: ${e.message}`); break; }
  }
  try {
    const { ms, res } = await timedCall(maker, good[maker]);
    if (res.isError) problems.push(`${maker}: good recipe failed (${res.content?.[0]?.text || ""})`);
    if (ms > LIMIT_MS) problems.push(`${maker}: good recipe took ${ms} ms (limit ${LIMIT_MS} ms)`);
    if (Date.now() - t0 > COUNT * LIMIT_MS) problems.push(`${maker}: strange run too slow`);
    console.log(`${maker}: ${COUNT} bad inputs max ${maxMs} ms, good recipe ${ms} ms ${res.isError ? "FAIL" : "ok"}`);
  } catch (e) { problems.push(`${maker}: good recipe ${e.message}`); }
}
fs.rmSync(outDir, { recursive: true, force: true });
if (problems.length) { console.error(problems.slice(0, 10).join("\n")); process.exit(1); }
console.log("STRANGE INPUTS: PASS (300 per maker, one sentence, <=5s, one good recipe each)");
