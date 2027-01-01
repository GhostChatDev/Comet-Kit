// Behavior tests for the Parts and Pixel AI handoff and stale preview cleanup.
//   node --test tests/ai-handoff.test.mjs tests/pages_handoff.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseAIAnswer, COPIED_INSTRUCTION_MESSAGE } from "../site/ai-handoff.js";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const STEP2 = "2. Send it to your AI (Ghost Chat, ChatGPT, Claude...), then copy its answer";
const VOID = new Set(["meta", "link", "input", "br", "img", "hr"]);

class El {
  constructor(tag, doc) {
    this.tagName = tag.toUpperCase();
    this.doc = doc;
    this.children = [];
    this.parent = null;
    this.attrs = {};
    this.listeners = {};
    this.textContent = "";
    this.value = "";
    this.hidden = false;
    this.className = "";
    this.clientWidth = 358;
    this.width = 300;
    this.height = 150;
    this.cleared = 0;
  }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === "value") this.value = String(v); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  removeAttribute(k) { delete this.attrs[k]; if (k === "value") this.value = ""; }
  get href() { return this.getAttribute("href") || ""; }
  set href(v) { this.setAttribute("href", v); }
  get download() { return this.getAttribute("download") || ""; }
  set download(v) { this.setAttribute("download", v); }
  get id() { return this.getAttribute("id") || ""; }
  set id(v) { this.setAttribute("id", v); }
  append(...nodes) { for (const n of nodes) { n.parent = this; this.children.push(n); } }
  appendChild(n) { this.append(n); return n; }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  async click() { for (const fn of this.listeners.click || []) await fn({ type: "click" }); }
  getContext() {
    return { clearRect: () => { this.cleared += 1; }, putImageData() {}, drawImage() {}, imageSmoothingEnabled: false };
  }
  toBlob(cb) { cb(new Blob(["png"])); }
}

function parseHtml(html) {
  const doc = { byId: {}, createElement: (tag) => new El(tag, doc), getElementById: (id) => doc.byId[id] || null };
  const rootEl = new El("root", doc);
  const stack = [rootEl];
  const re = /<!--[\s\S]*?-->|<([^>]+)>|([^<]+)/g;
  for (const m of html.matchAll(re)) {
    if (!m[1]) { if (m[2].trim()) stack.at(-1).append(Object.assign(new El("text", doc), { textContent: m[2].trim() })); continue; }
    const raw = m[1];
    if (raw.startsWith("/")) { stack.pop(); continue; }
    if (raw.startsWith("!")) continue;
    const tag = raw.split(/[\s/]/)[0].toLowerCase();
    const el = new El(tag, doc);
    for (const [, k, v] of raw.matchAll(/([a-zA-Z-]+)(?:="([^"]*)")?/g)) el.setAttribute(k, v ?? "");
    stack.at(-1).append(el);
    if (el.id) doc.byId[el.id] = el;
    if (!VOID.has(tag) && !raw.endsWith("/")) stack.push(el);
  }
  return { doc, root: rootEl };
}

function allText(el) {
  return [el.textContent, ...el.children.map(allText)].filter(Boolean).join(" ");
}

async function loadPage(name, deps) {
  const html = fs.readFileSync(path.join(root, "site", `${name}.html`), "utf8");
  const { doc, root: rootEl } = parseHtml(html);
  const urls = new Set();
  const urlApi = {
    createObjectURL: () => { const u = `blob:test-${urls.size + 1}`; urls.add(u); return u; },
    revokeObjectURL: (u) => urls.delete(u),
  };
  class ImageData { constructor(data, width, height) { Object.assign(this, { data, width, height }); } }
  const sandbox = {
    document: doc,
    window: { devicePixelRatio: 2 },
    URL: urlApi,
    Blob,
    ImageData,
    Option: function Option(text, value) { return Object.assign(new El("option", doc), { textContent: text, value }); },
    structuredClone,
    navigator: deps.navigator || { clipboard: { writeText: async () => {} } },
    fetch: deps.fetch || (async () => ({ text: async () => "", json: async () => ({ templates: [] }) })),
    requestAnimationFrame: () => 1,
    setTimeout,
    clearTimeout,
    kitUrl: async (p) => p,
    ...deps,
  };
  let src = fs.readFileSync(path.join(root, "site", `${name}.js`), "utf8");
  src = src.replace(/^import\s+.*?from\s+"[^"]+";\s*$/gm, "");
  // Pages declare lazy engines with a bare `let buildPart, makePart;` and fill
  // them in loadEngines(). The test already passes those names in, so drop a
  // bare let line when every name on it is supplied by the sandbox.
  src = src.replace(/^\s*let\s+([A-Za-z_$][\w$]*(?:\s*,\s*[A-Za-z_$][\w$]*)*);\s*$/gm, (m, names) =>
    names.split(",").map((s) => s.trim()).every((n) => n in sandbox) ? "" : m);
  // Pixel's start() imports its engine unguarded (`await import(await kitUrl(...))`).
  // Hand it the sandbox fakes instead of a real module load the test cannot do.
  sandbox.__engines = sandbox;
  src = src.replace(/await\s+import\(\s*await\s+kitUrl\("[^"]*"\)\s*\)/g, "__engines");
  const keys = Object.keys(sandbox);
  const fn = new Function(...keys, `"use strict";\n${src}`);
  fn(...keys.map((k) => sandbox[k]));
  return { doc, root: rootEl, urls };
}

const tick = (ms = 20) => new Promise((r) => setTimeout(r, ms));
async function waitFor(check, what) {
  for (let i = 0; i < 50; i += 1) {
    if (check()) return;
    await tick(10);
  }
  assert.fail(`timed out waiting for ${what}`);
}

function assertFourSteps(doc, actionLabel) {
  const has = (el, pred) => pred(el) || el.children.some((c) => has(c, pred));
  const card = doc.getElementById("copy");
  const section = (() => { let n = card; while (n.parent && !n.children.includes(doc.getElementById("answer"))) n = n.parent; return n; })();
  const order = section.children.map((el) => el.tagName);
  const copyRow = section.children.find((el) => has(el, (child) => child.id === "copy"));
  const iCopyRow = section.children.indexOf(copyRow);
  const iStep2 = section.children.findIndex((el) => el.tagName === "P" && allText(el) === STEP2);
  assert.ok(iCopyRow !== -1 && iStep2 === iCopyRow + 1, `step 2 text sits right after step 1 button (${order.join(",")})`);
  const link = section.children[iStep2 + 1].children.find((el) => el.tagName === "A");
  assert.equal(link.href, "https://ghostchat.tech");
  assert.equal(allText(link).trim(), "Open Ghost Chat");
  assert.equal(section.children[iStep2 + 2].tagName, "LABEL");
  assert.equal(allText(section.children[iStep2 + 2]).trim(), "3. Paste the answer here");
  assert.equal(section.children[iStep2 + 3].id, "answer");
  const btn = section.children[iStep2 + 4];
  assert.ok(has(btn, (el) => el.id === "use"));
  assert.equal(allText(doc.getElementById("use")).trim(), actionLabel);
}

function checkCleared(stage, status, expected, ids) {
  assert.equal(stage.hidden, true, "old preview canvas is hidden");
  assert.equal(status.textContent, expected);
  assert.match(status.className, /error/);
  for (const id of ids) {
    const link = stage.doc.getElementById(id);
    assert.equal(link.getAttribute("href"), null, `${id} has no href`);
    assert.equal(link.getAttribute("aria-disabled"), "true", `${id} is disabled`);
  }
}

const partOk = async (next) => ({
  ok: true, name: next.name || "part", files: { step: "STEP", stl: "STL", glb: new Uint8Array([1]) },
  size: [20, 20, 5], volumeCm3: 1, grams: 2, material: next.material || "pla", warnings: [],
});
const fakeSolid = () => ({ boundingBox: () => ({ min: [0, 0, 0], max: [10, 10, 10] }), mirror: () => fakeSolid(), scale: () => ({ delete() {} }), delete() {} });
// Use the same marker as the real copied part guide, without its example recipe.
const instructionText = "A part is JSON\nMake: a bracket";

async function setupParts(overrides = {}) {
  const page = await loadPage("parts", {
    parseAIAnswer,
    createViewer: () => ({ setModel() {} }),
    ...overrides,
    // The part is built once: the page sees its body through `seen`, and a picture that fails throws from there.
    makePart: async (r, { seen }) => {
      const made = await (overrides.makePart || partOk)(r);
      if (made.ok) { if (r.renderFail) throw new Error("render broke"); seen(fakeSolid(), { name: r.name || "p", colour: "#abc" }); }
      return made;
    },
  });
  await waitFor(() => page.doc.getElementById("status").textContent.startsWith("Ready"), "example part ready");
  return page;
}

test("Parts page shows the four-step handoff and links to Ghost Chat", async () => {
  const { doc } = await setupParts();
  assertFourSteps(doc, "4. Build it");
  assert.equal(doc.getElementById("answer").getAttribute("placeholder"), "Paste the answer here");
});

test("Parts rejects copied instructions and keeps the error after clearing the old preview", async () => {
  const pre = parseAIAnswer(instructionText);
  assert.equal(pre.reason, "instruction", "fixture text is recognised by the shared parser");
  const page = await setupParts();
  const { doc } = page;
  doc.getElementById("answer").value = instructionText;
  await doc.getElementById("use").click();
  checkCleared(doc.getElementById("stage"), doc.getElementById("status"), COPIED_INSTRUCTION_MESSAGE, ["dl-step", "dl-stl", "dl-glb", "dl-json"]);
  assert.equal(doc.getElementById("size").textContent, "");
});

test("Parts clears stale preview and downloads on invalid JSON, validation failure, and render failure, then recovers", async () => {
  const page = await setupParts({ makePart: async (next) => (next.bad ? { ok: false, problems: ["bad recipe"] } : partOk(next)) });
  const { doc } = page;
  const status = doc.getElementById("status");
  for (const [text, expected] of [
    ["not json at all", "I could not read that as a part recipe. Paste the whole answer of your AI."],
    [JSON.stringify({ kind: "part", name: "bad", bad: true }), "bad recipe"],
  ]) {
    doc.getElementById("answer").value = text;
    await doc.getElementById("use").click();
    checkCleared(doc.getElementById("stage"), status, expected, ["dl-step", "dl-stl", "dl-glb", "dl-json"]);
  }
  doc.getElementById("answer").value = JSON.stringify({ kind: "part", name: "boom", renderFail: true });
  await doc.getElementById("use").click();
  await waitFor(() => status.className.includes("error"), "render failure error");
  assert.equal(doc.getElementById("stage").hidden, true);
  assert.equal(doc.getElementById("dl-step").getAttribute("href"), null);
  assert.match(status.textContent, /render broke/);

  doc.getElementById("answer").value = `Here is the part:\n\`\`\`json\n${JSON.stringify({ kind: "part", name: "ring" })}\n\`\`\``;
  await doc.getElementById("use").click();
  await waitFor(() => status.textContent.startsWith("Ready"), "valid AI answer builds");
  assert.equal(doc.getElementById("stage").hidden, false);
  assert.ok(doc.getElementById("dl-step").href.startsWith("blob:"));
});

const pixelOk = (next) => {
  if (!next.parts || !next.size) return { problems: ["size is needed"], warnings: [], meta: { rows: [] }, rgba: new Uint8Array(4), width: 1, height: 1 };
  return { problems: [], warnings: [], meta: { rows: [{ y: 0, fps: 4, frames: 1 }], cell: next.size }, rgba: new Uint8Array(next.size[0] * next.size[1] * 4), width: next.size[0], height: next.size[1] };
};

async function setupPixel(makeSheet = pixelOk) {
  const guide = `Guide\n\`\`\`json\n${JSON.stringify({ kind: "pixel", name: "slime", size: [8, 8], parts: [{ name: "a" }] })}\n\`\`\`\n`;
  const page = await loadPage("pixel", {
    parseAIAnswer,
    makeSheet,
    makeTurnSheet: () => { throw new Error("not used"); },
    fetch: async (url) => ({ text: async () => guide, json: async () => ({ templates: [] }) }),
  });
  await waitFor(() => page.doc.getElementById("draw-status").textContent.startsWith("8 x 8 px"), "example pixel drawn");
  return page;
}

test("Pixel page shows the four-step handoff and clears the picture and downloads on errors, then recovers", async () => {
  const page = await setupPixel();
  const { doc } = page;
  assertFourSteps(doc, "4. Draw it");
  const view = doc.getElementById("draw-view");
  const status = doc.getElementById("draw-status");
  assert.equal(view.hidden, false);

  const pre = parseAIAnswer(instructionText);
  doc.getElementById("answer").value = instructionText;
  await doc.getElementById("use").click();
  checkCleared(view, status, pre.message, ["draw-png", "draw-json"]);

  doc.getElementById("answer").value = "definitely { broken";
  await doc.getElementById("use").click();
  assert.equal(view.hidden, true);
  assert.equal(view.cleared > 0, true, "old pixels were wiped from the canvas");
  assert.equal(doc.getElementById("draw-png").getAttribute("href"), null);

  doc.getElementById("answer").value = JSON.stringify({ kind: "pixel", name: "x" });
  await doc.getElementById("use").click();
  assert.equal(view.hidden, true);
  assert.match(status.textContent, /size is needed/);
  assert.equal(doc.getElementById("draw-json").getAttribute("href"), null);

  doc.getElementById("answer").value = `Answer: ${JSON.stringify({ kind: "pixel", name: "dot", size: [4, 4], parts: [{ name: "a" }] })}`;
  await doc.getElementById("use").click();
  assert.equal(view.hidden, false);
  assert.ok(status.textContent.startsWith("4 x 4 px"));
  assert.ok(doc.getElementById("draw-json").href.startsWith("blob:"));

  // Turning section is untouched by a draw error.
  assert.equal(doc.getElementById("turn-view").hidden, false);
});
