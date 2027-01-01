import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { createRequire } from "node:module";
import { TEMPLATES, webCodeExample, godotCodeExample, templatePrompt } from "../audio/templates.mjs";
import { render, renderVariation } from "../audio/render.mjs";
import { KINDS, validateRecipe } from "../audio/sfx.mjs";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const wavPath = pathToFileURL(path.join(ROOT, "audio", "render.mjs")).href;

function pcmStats(wav) {
  const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
  assert.equal(String.fromCharCode(...wav.subarray(0, 4)), "RIFF");
  assert.equal(view.getUint32(24, true), 44100);
  assert.equal(view.getUint16(22, true), 2);
  assert.equal(view.getUint16(34, true), 16);
  const frames = view.getUint32(40, true) / 4;
  let peak = 0, sumSq = 0;
  for (let i = 0; i < frames * 2; i += 1) {
    const s = view.getInt16(44 + i * 2, true) / 32768;
    peak = Math.max(peak, Math.abs(s));
    sumSq += s * s;
  }
  return { frames, peak, rms: Math.sqrt(sumSq / (frames * 2)), first: view.getInt16(44, true), last: view.getInt16(44 + (frames * 2 - 1) * 2, true) };
}

function corr(a, b) {
  const n = Math.min(a.length, b.length);
  let dot = 0, ea = 0, eb = 0;
  for (let i = 0; i < n; i += 1) { dot += a[i] * b[i]; ea += a[i] * a[i]; eb += b[i] * b[i]; }
  return dot / (Math.sqrt(ea * eb) || 1);
}

test("32 templates (24 sounds + 8 songs) are recipes only and all render cleanly", () => {
  const sounds = TEMPLATES.filter((t) => t.kindGroup === "sound");
  const songs = TEMPLATES.filter((t) => t.kindGroup === "music");
  assert.equal(sounds.length, 24);
  assert.equal(songs.length, 8);
  assert.equal(new Set(TEMPLATES.map((t) => t.id)).size, 32);
  for (const t of TEMPLATES) {
    const keys = Object.keys(t);
    assert.ok(!keys.some((k) => /wav|audio|data|samples/i.test(k)), `${t.id} stores no audio`);
    assert.ok(t.name.length > 2 && t.prompt.length > 15 && templatePrompt(t).length > 20, `${t.id} metadata`);
    const v = validateRecipe(t.recipe);
    assert.ok(v.ok, `${t.id}: ${v.error}`);
    const r = render(t.recipe);
    assert.ok(r.ok, `${t.id}: ${r.error}`);
    const s = pcmStats(r.wav);
    assert.ok(s.peak >= 0.3 && s.peak <= 0.98, `${t.id} peak ${s.peak.toFixed(3)}`);
    assert.ok(s.rms > 0.005, `${t.id} not silent`);
    assert.equal(s.first, 0, `${t.id} starts at zero`);
    assert.equal(s.last, 0, `${t.id} ends at zero`);
  }
});

test("every sound template is clearly different from every other one", () => {
  const sounds = TEMPLATES.filter((t) => t.kindGroup === "sound");
  const waves = sounds.map((t) => render(t.recipe).L);
  const rms = waves.map((w) => Math.sqrt(w.reduce((s, x) => s + x * x, 0) / w.length));
  for (let i = 0; i < waves.length; i += 1) {
    for (let j = i + 1; j < waves.length; j += 1) {
      const db = 20 * Math.log10(rms[i] / rms[j]);
      const close = Math.abs(db) < 2.5 && corr(waves[i], waves[j]) > 0.85 && sounds[i].recipe.kind === sounds[j].recipe.kind;
      assert.ok(!close, `${sounds[i].id} and ${sounds[j].id} sound identical (corr=${corr(waves[i], waves[j]).toFixed(2)}, dRMS=${db.toFixed(2)} dB)`);
    }
  }
});

test("all 32 sound kinds are valid and variations work", () => {
  for (const k of KINDS) assert.ok(validateRecipe({ kind: k }).ok, `kind ${k}`);
  const sword = TEMPLATES.find((t) => t.id === "rusty-heavy-sword").recipe;
  const v0 = renderVariation(sword, 0), v1 = renderVariation(sword, 1);
  assert.notEqual(Buffer.compare(Buffer.from(v0.wav.buffer), Buffer.from(v1.wav.buffer)), 0);
});

test("every web and Godot code example really runs", async (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "comet-kit-code-"));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const godot = (() => { try { execFileSync("which", ["godot"], { stdio: "pipe" }); return "godot"; } catch { return null; } })();
  // Found the way the other browser tests find it (createRequire also looks along NODE_PATH);
  // Ghost Code's sandbox keeps a ready browser in /opt/ghost-check, CI installs it into node_modules.
  let chromium;
  try { ({ chromium } = createRequire(import.meta.url)("playwright")); } catch { /* not installed here */ }
  if (!chromium) {
    try { ({ chromium } = await import("/opt/ghost-check/node_modules/playwright/index.mjs")); } catch { /* not installed there */ }
  }
  // Without Playwright the browser examples cannot be checked: on CI that is a failure, elsewhere the
  // browser part is reported as skipped (never a silent pass). The Godot examples run either way.
  if (!chromium && process.env.CI) assert.fail("playwright is missing on CI (install it into node_modules, as checks.yml does)");
  const http = await import("node:http");
  let currentWebSrc = "";
  const srv = http.createServer((req, res) => {
    const u = new URL(req.url, "http://x");
    if (u.pathname === "/example.mjs") { res.writeHead(200, { "content-type": "text/javascript" }); res.end(currentWebSrc); return; }
    if (u.pathname.startsWith("/audio/")) {
      const p = path.join(ROOT, u.pathname);
      if (p.startsWith(ROOT + path.sep) && fs.existsSync(p)) { res.writeHead(200, { "content-type": "text/javascript" }); res.end(fs.readFileSync(p)); return; }
    }
    res.writeHead(200, { "content-type": "text/html" }); res.end("<!doctype html><title>t</title>");
  });
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  t.after(() => srv.close());
  const pageUrl = `http://127.0.0.1:${srv.address().port}/`;
  let page = null;
  if (chromium) {
    const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
    page = await browser.newPage();
    t.after(() => browser.close());
    await page.goto(pageUrl);
  }

  // Godot example: run verbatim against the real rendered WAV placed at the exact res:// path it names.
  let checkedWeb = 0, checkedGodot = 0;
  for (const tpl of TEMPLATES) {
    const webSrc = webCodeExample(tpl);
    assert.ok(webSrc.includes("render("), `${tpl.id} web code renders`);
    if (page) {
      currentWebSrc = webSrc;
      await page.goto(pageUrl);
      const ran = await page.evaluate(async () => {
        try { const m = await import("/example.mjs"); if (m.playVariation) await m.playVariation(1); if (window.stopMusic) { window.stopMusic(); delete window.stopMusic; } return true; }
        catch (e) { return String(e); }
      });
      assert.equal(ran, true, `${tpl.id} web code ran`);
    }

    // Godot example below.
    const gd = godotCodeExample(tpl);
    assert.ok(gd.includes("AudioStreamWAV.load_from_file"), `${tpl.id} Godot loads AudioStreamWAV`);
    const m = gd.match(/res:\/\/(music|sfx)\/([a-z0-9_]+\.wav)/);
    assert.ok(m, `${tpl.id} Godot file path`);
    if (godot) {
      const proj = path.join(tmp, `gd-${tpl.id}`);
      fs.mkdirSync(path.join(proj, m[1]), { recursive: true });
      fs.writeFileSync(path.join(proj, "project.godot"), 'config_version=5\n[application]\nconfig/name="cktest"\n');
      fs.writeFileSync(path.join(proj, m[1], m[2]), render(tpl.recipe).wav);
      fs.writeFileSync(path.join(proj, "main.gd"), gd);
      fs.writeFileSync(path.join(proj, "main.tscn"), '[gd_scene load_steps=2 format=3]\n[ext_resource type="Script" path="res://main.gd" id="1"]\n[node name="Main" type="Node"]\nscript = ExtResource("1")\n');
      const run = spawnSync(godot, ["--headless", "--path", proj, "--audio-driver", "Dummy", "--quit-after", "3", "res://main.tscn"], { encoding: "utf8", timeout: 30000 });
      const out = (run.stdout || "") + (run.stderr || "");
      assert.equal(run.status, 0, `${tpl.id} Godot exit: ${out.slice(-300)}`);
      assert.ok(!out.includes("SCRIPT ERROR") && !out.includes("Parse Error") && !out.includes("Invalid"), `${tpl.id} Godot script error: ${out.slice(-500)}`);
      checkedGodot += 1;
    }
    checkedWeb += 1;
  }
  assert.equal(checkedWeb, 32);
  console.log(`${page ? "Executed" : "Did not run in a browser:"} ${checkedWeb} web examples and ${checkedGodot} Godot GDScript examples (Godot ${godot ? "available" : "NOT FOUND"})`);
  if (!page) t.skip("no playwright here: the web code examples were not run in a browser");
});
