// Step 2 Safe ground: run each maker on COUNT DIFFERENT broken inputs (>=200,
// seeded random fields and random wrong values, not fixed repeats) plus 1 good
// recipe. Supervised by a parent thread so a synchronous infinite loop in a
// maker cannot block the timeout: the worker is terminated and the run fails.
import { Worker } from "node:worker_threads";
import fs from "node:fs";
import crypto from "node:crypto";
import os from "node:os";
import path from "node:path";
import { TEMPLATES } from "../audio/templates.mjs";
import { render } from "../audio/render.mjs";
import { runToolDirect } from "../mcp/tools.mjs";

const LIMITS = JSON.parse(fs.readFileSync(new URL("../tests/limits.json", import.meta.url), "utf8"));
const COUNT = LIMITS.strange_inputs_per_maker || 300;
const LIMIT_MS = Number(process.env.COMET_SAFE_LIMIT_MS) > 0
  ? Number(process.env.COMET_SAFE_LIMIT_MS)
  : (LIMITS.strange_timeout_seconds || 5) * 1000;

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

if (process.argv.includes("--worker")) {
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "comet-safe-w-"));
  const ctx = { outDir, counter: 0 };
  process.on("message", async (job) => {
    if (job.stop) {
      fs.rmSync(outDir, { recursive: true, force: true });
      process.exit(0);
    }
    const t0 = Date.now();
    try {
      // Test hook: prove a synchronous block is caught even though timers starve.
      if (process.env.COMET_SAFE_BLOCK_MS && job.maker === "make_3d" && job.i === 5) {
        const until = Date.now() + Number(process.env.COMET_SAFE_BLOCK_MS);
        while (Date.now() < until) { /* busy loop */ }
      }
      const res = await runToolDirect(job.maker, job.args, ctx);
      const files = fs.readdirSync(outDir);
      let largest = 0;
      for (const f of files) {
        const st = fs.statSync(path.join(outDir, f));
        if (st.isFile()) largest = Math.max(largest, st.size);
      }
      process.send({ id: job.id, ms: Date.now() - t0, res, largest, fileCount: files.length });
    } catch (e) {
      process.send({ id: job.id, ms: Date.now() - t0, err: String(e.message || e) });
    }
  });
} else {
  // Seeded PRNG so runs are repeatable but every wrong value is drawn at random.
  let seed = 20261228;
  const rnd = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const ri = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));
  const barn = JSON.parse(fs.readFileSync(new URL("../templates/barn/recipe.json", import.meta.url), "utf8"));
  const cube = { name: "cube", size: [8, 8, 8], palette: { red: "#b5402f" }, parts: [{ name: "b", shape: "box", at: [1, 1, 1], size: [6, 6, 6], colour: "red" }] };
  const tag = (i) => `${i}-${ri(100000, 999999)}`;

  // Every generator picks a random field and a random wrong value (drawn strictly
  // outside legal bounds). A random unknown key is added too, so all COUNT inputs
  // are genuinely distinct (and no input can pass by accident).
  const wrongKey = (r) => { r[`badField${ri(100000, 999999)}_${Math.floor(rnd() * 1e9)}`] = "bad"; return r; };

  function bad3d(i) {
    if (rnd() < 0.1) return { recipe: wrongKey({ ...structuredClone(barn) }) };
    const r = structuredClone(barn);
    switch (ri(0, 7)) {
      case 0: r.size = pick([[0, ri(1, 9), ri(1, 9)], [65 + ri(1, 999), 4, 4], [-ri(1, 99), 4, 4], [4, 4], ["a", 4, 4], null]); break;
      case 1: r.parts = pick([[], [{}], [{ name: `p${i}`, shape: "nope", at: [0, 0, 0], size: [1, 1, 1], colour: "#fff" }]]); break;
      case 2: r.name = pick(["", ri(1, 1e9), null, `bad name ${tag(i)}`]); break;
      case 3: r.parts[0].at = pick([[1000 + i, ri(0, 99), 0], [-999 - i, 0, 0], [1.5 + rnd(), 2, 3], null]); break;
      case 4: r.parts[0].size = pick([[0, ri(1, 9), ri(1, 9)], [-ri(1, 50), 2, 2], [1000 + i, 2, 2], "big", null]); break;
      case 5: r.palette = pick([{ red: `nope-${tag(i)}` }, `red-${i}`, [], { [`c${i}`]: "#12" }]); break;
      case 6: r.parts[0].colour = pick([`no-such-colour-${tag(i)}`, ri(1, 999), null]); break;
      default: r.parts[0].shape = pick([`nope${tag(i)}`, "", ri(1, 999)]); break;
    }
    return { recipe: wrongKey(r) };
  }

  const badGen = {
    make_3d: (i) => (rnd() < 0.2 ? { recipe: wrongKey({ ...structuredClone(barn), heightCm: pick([0, -ri(1, 99), 31 + i]) }) } : bad3d(i)),
    make_sprite: (i) => bad3d(i),
    make_sheet: (i) => {
      const a = bad3d(i);
      if (a.recipe && rnd() < 0.4) a.directions = pick([3, 7, 0, -ri(1, 50)]);
      return a;
    },
    make_sound: (i) => {
      const r = { kind: "sword", seed: 7, length: 1.3 };
      switch (ri(0, 5)) {
        case 0: r.length = pick([-rnd() * 100 - i, 0, 999 + i, "long"]); break;
        case 1: r.swing = rnd() * 50 + 1.1; break;
        case 2: r.kind = pick([`nope${tag(i)}`, "music", ""]); break;
        case 3: r.variations = 64 + ri(1, 500); break;
        case 4: r.sampleRate = pick([44100 + ri(1, 999), 100, 99999]); break;
        default: r.seed = -ri(1, 1e6); break;
      }
      return { recipe: wrongKey(r) };
    },
    make_song: (i) => {
      const r = { kind: "music", style: "synthwave", mood: "dark", tempo: 104, length: 8, seed: 7 };
      const out = { recipe: r };
      switch (ri(0, 5)) {
        case 0: r.length = pick([0, -ri(1, 50), 46 + i, "x"]); break;
        case 1: r.tempo = pick([1, 0, -ri(1, 99), 500 + i]); break;
        case 2: r.style = `nope${tag(i)}`; break;
        case 3: r.mood = `nope${tag(i)}`; break;
        case 4: r.seed = -ri(1, 1e6); break;
        default: out.loop = pick(["yes", 1, 2]); break;
      }
      if (out.loop === undefined && rnd() < 0.2) out.loop = pick(["yes", 1, {}]);
      wrongKey(r);
      return out;
    },
    make_part: (i) => {
      const ring = (patch) => ({ recipe: { kind: "part", name: `ring${i}`, parts: [{ name: "ring", shape: "tube", d: 12, inner: 5.5, h: 8, ...patch }] } });
      let out;
      switch (ri(0, 5)) {
        case 0: out = { recipe: { kind: "part", name: `ring${i}`, parts: [{ name: "ring", shape: "tube", d: -(1 + i), inner: 1, h: 8 }] } }; break;
        case 1: out = ring({ inner: 12 + i + rnd() }); break;
        case 2: out = { recipe: { kind: "part", name: `bad name ${tag(i)}`, parts: [{ name: "ring", shape: "tube", d: 12, inner: 5.5, h: 8 }] } }; break;
        case 3: out = ring({ shape: `nope${tag(i)}` }); break;
        case 4: out = { recipe: { kind: "part", name: `ring${i}`, material: `nope${tag(i)}`, parts: [{ name: "ring", shape: "tube", d: 12, inner: 5.5, h: 8 }] } }; break;
        default: out = ring({ h: -ri(1, 999) - i }); break;
      }
      wrongKey(out.recipe);
      return out;
    },
    make_pixel: (i) => {
      const gem = (patch) => ({ recipe: { kind: "pixel", name: `gem${i}`, size: [8, 8], parts: [{ name: "a", shape: "ellipse", at: [1, 1], size: [6, 6], colour: "#3f6fa8", ...patch }] } });
      let out;
      switch (ri(0, 5)) {
        case 0: out = { recipe: { kind: "pixel", name: `gem${i}`, size: [129 + i, 8], parts: [{ name: "a", shape: "ellipse", at: [1, 1], size: [6, 6], colour: "#3f6fa8" }] } }; break;
        case 1: out = gem({ at: [600 + i + ri(1, 500), -ri(1, 500)] }); break;
        case 2: out = { recipe: { kind: "pixel", name: `bad name ${tag(i)}`, size: [8, 8], parts: [{ name: "a", shape: "ellipse", at: [1, 1], size: [6, 6], colour: "#3f6fa8" }] } }; break;
        case 3: out = gem({ shape: `nope${tag(i)}` }); break;
        case 4: out = gem({ colour: `not-a-colour-${tag(i)}` }); break;
        default: out = gem({ size: [0, 0] }); break;
      }
      wrongKey(out.recipe);
      return out;
    },
    make_pack: (i) => {
      const k = ri(0, 2);
      if (k === 0) return { name: `pack${i}`, recipes: Array.from({ length: 31 + (i % 50) }, () => ({ kind: "coin" })), [`extra${i}`]: rnd() };
      if (k === 1) return { name: `pack${i}`, recipes: [{ kind: "coin", [`bad${ri(100000, 999999)}`]: rnd() }, { kind: `nope${tag(i)}` }] };
      return { name: `pack${i}`, recipes: { bad: i, r: rnd() } };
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

  // One fresh worker process per maker, so a hung worker is killed and never reused.
  async function runMaker(maker, gen) {
    const child = (await import("node:child_process")).spawn(process.execPath, [new URL(import.meta.url).pathname, "--worker"], {
      env: { ...process.env }, stdio: ["ignore", "pipe", "pipe", "ipc"],
    });
    const problems = [];
    const seen = new Set();
    let maxMs = 0;
    let slowestGood = 0;
    let largest = 0;
    let files = 0;
    let seq = 0;
    const pending = new Map();
    let childStderr = "";
    child.stderr.on("data", (d) => { childStderr += d; });
    child.on("message", (m) => {
      const p = pending.get(m.id);
      if (p) { pending.delete(m.id); p(m); }
    });
    const call = (args, label) => new Promise((resolve, reject) => {
      const id = ++seq;
      const t0 = Date.now();
      const timer = setTimeout(() => {
        pending.delete(id);
        // Killing the process is the only way to stop a synchronous infinite loop.
        child.kill("SIGKILL");
        reject(new Error(`exceeded ${LIMIT_MS} ms (limit ${LIMIT_MS} ms)`));
      }, LIMIT_MS);
      pending.set(id, (m) => {
        clearTimeout(timer);
        resolve({ wallMs: Date.now() - t0, m });
      });
      child.send({ id, maker, args, i: seq, label });
    });

    try {
      for (let i = 0; i < COUNT; i++) {
        const args = gen(i);
        seen.add(JSON.stringify(args));
        let out;
        try { out = await call(args, "bad"); } catch (e) { problems.push(`${maker} #${i}: ${e.message}`); break; }
        const { wallMs, m } = out;
        maxMs = Math.max(maxMs, wallMs);
        largest = Math.max(largest, m.largest || 0);
        if (m.err) { problems.push(`${maker} #${i}: threw ${m.err}`); break; }
        if (wallMs > LIMIT_MS || m.ms > LIMIT_MS) { problems.push(`${maker} #${i}: bad input took ${Math.max(wallMs, m.ms)} ms (limit ${LIMIT_MS} ms)`); break; }
        const res = m.res || {};
        const txt = (res.content || []).map((c) => c.text).filter(Boolean).join(" ");
        const nSent = (txt.match(/[.!?](?:\s|$)/g) || []).length;
        if (!res.isError) { problems.push(`${maker} #${i}: bad recipe was NOT refused`); break; }
        if (nSent !== 1 || !txt.endsWith(".") || txt.length > 400) { problems.push(`${maker} #${i}: not one helpful sentence: ${txt.slice(0, 100)}`); break; }
      }
      if (seen.size < COUNT) problems.push(`${maker}: only ${seen.size} different bad inputs, need ${COUNT}`);
      if (!child.killed) {
        try {
          const { wallMs, m } = await call(good[maker], "good");
          slowestGood = m.ms || wallMs;
          files = m.fileCount || 0;
          if (m.err || m.res?.isError) problems.push(`${maker}: good recipe failed (${m.err || m.res?.content?.[0]?.text || ""})`);
          if (wallMs > LIMIT_MS) problems.push(`${maker}: good recipe took ${wallMs} ms (limit ${LIMIT_MS} ms)`);
        } catch (e) { problems.push(`${maker}: good recipe ${e.message}`); }
      }
    } finally {
      child.kill("SIGKILL");
    }
    console.log(`${maker}: ${seen.size} different bad inputs (max ${maxMs} ms), good recipe ${slowestGood} ms ${problems.length ? "FAIL" : "ok"}${childStderr.trim() ? " stderr: " + childStderr.trim().slice(0, 120) : ""}`);
    return { problems, distinct: seen.size, maxMs, slowestGood, largest, files };
  }

  const problems = [];
  const distinctCounts = {};
  const measured = { slowest_call_ms: 0, slowest_maker_total_ms: 0, largest_file_bytes: 0, file_count: 0 };
  for (const [maker, gen] of Object.entries(badGen)) {
    const t0 = Date.now();
    const r = await runMaker(maker, gen);
    problems.push(...r.problems);
    distinctCounts[maker] = r.distinct;
    measured.slowest_call_ms = Math.max(measured.slowest_call_ms, r.maxMs, r.slowestGood);
    measured.slowest_maker_total_ms = Math.max(measured.slowest_maker_total_ms, Date.now() - t0);
    measured.largest_file_bytes = Math.max(measured.largest_file_bytes, r.largest);
    measured.file_count += r.files;
    if (r.largest > LIMITS.max_file_bytes) problems.push(`${maker} made a file of ${r.largest} bytes (limit ${LIMITS.max_file_bytes})`);
  }
  console.log("DISTINCT: " + JSON.stringify(distinctCounts));
  console.log(`MEASURED: ${JSON.stringify(measured)}`);
  if (problems.length) { console.error(problems.slice(0, 10).join("\n")); process.exit(1); }
  console.log(`STRANGE INPUTS: PASS (${COUNT} different per maker, one sentence, <=${LIMIT_MS} ms, one good recipe each)`);
}
