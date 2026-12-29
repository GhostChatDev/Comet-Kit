// Hand-off behaviour of the Studio page (site/studio.html + site/studio.js):
// the four steps, the copied-instruction message, and no stale preview after an error.
// Runs with no browser: a tiny fake DOM stands in for the page.
//   node --test tests/studio_handoff.test.mjs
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
    this.disabled = false;
    this.className = "";
    this.clientWidth = 358;
    this.width = 300;
    this.height = 150;
    this.cleared = 0;
    const self = this;
    this.classList = {
      add(c) { self.className = `${self.className} ${c}`.trim(); },
      toggle(c, force) {
        const has = self.className.split(/\s+/).includes(c);
        const on = force === undefined ? !has : Boolean(force);
        self.className = on ? `${self.className} ${c}`.trim() : self.className.split(/\s+/).filter((x) => x && x !== c).join(" ");
      },
    };
  }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === "value") this.value = String(v); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  removeAttribute(k) { delete this.attrs[k]; if (k === "value") this.value = ""; }
  get href() { return this.getAttribute("href") || ""; }
  set href(v) { this.setAttribute("href", v); }
  get id() { return this.getAttribute("id") || ""; }
  set id(v) { this.setAttribute("id", v); }
  append(...nodes) { for (const n of nodes) { n.parent = this; this.children.push(n); } }
  appendChild(n) { this.append(n); return n; }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  async click() { for (const fn of this.listeners.click || []) await fn({ type: "click" }); }
  pause() {}
  getContext() {
    return { clearRect: () => { this.cleared += 1; }, putImageData() {}, drawImage() {}, imageSmoothingEnabled: false };
  }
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

const tick = (ms = 20) => new Promise((r) => setTimeout(r, ms));
async function waitFor(check, what) {
  for (let i = 0; i < 50; i += 1) {
    if (check()) return;
    await tick(10);
  }
  assert.fail(`timed out waiting for ${what}`);
}

function assertFourSteps(doc) {
  const has = (el, pred) => pred(el) || el.children.some((c) => has(c, pred));
  const card = doc.getElementById("copy");
  const section = (() => { let n = card; while (n.parent && !n.children.includes(doc.getElementById("answer"))) n = n.parent; return n; })();
  const copyRow = section.children.find((el) => has(el, (child) => child.id === "copy"));
  const iCopyRow = section.children.indexOf(copyRow);
  const iStep2 = section.children.findIndex((el) => el.tagName === "P" && allText(el) === STEP2);
  assert.ok(iCopyRow !== -1 && iStep2 === iCopyRow + 1, "step 2 sits right after the step 1 button");
  const link = section.children[iStep2 + 1].children.find((el) => el.tagName === "A");
  assert.equal(link.href, "https://ghostchat.tech");
  assert.equal(allText(link).trim(), "Open Ghost Chat");
  assert.equal(section.children[iStep2 + 2].tagName, "LABEL");
  assert.equal(allText(section.children[iStep2 + 2]).trim(), "3. Paste the answer here");
  assert.equal(section.children[iStep2 + 3].id, "answer");
  const btn = section.children[iStep2 + 4];
  assert.ok(has(btn, (el) => el.id === "use"));
  assert.equal(allText(doc.getElementById("use")).trim(), "4. Make it");
}

const pixelRecipe = { kind: "pixel", name: "dot", size: [8, 8], parts: [{ name: "a" }] };
const instructionText = "A part is JSON\nMake: a bracket";

async function setupStudio() {
  const html = fs.readFileSync(path.join(root, "site", "studio.html"), "utf8");
  const { doc } = parseHtml(html);
  const urls = new Set();
  const urlApi = {
    createObjectURL: () => { const u = `blob:test-${urls.size + 1}`; urls.add(u); return u; },
    revokeObjectURL: (u) => urls.delete(u),
  };
  class ImageData { constructor(data, width, height) { Object.assign(this, { data, width, height }); } }
  const fetch = async (url) => ({
    ok: true,
    text: async () => {
      if (url.endsWith("index.json")) return JSON.stringify({ templates: [{ recipe: "demo.json" }] });
      if (url.endsWith("demo.json")) return JSON.stringify(pixelRecipe);
      return "";
    },
  });
  const sandbox = {
    document: doc,
    window: { devicePixelRatio: 2 },
    URL: urlApi,
    Blob,
    ImageData,
    Option: function Option(text, value) { return Object.assign(new El("option", doc), { textContent: text, value }); },
    structuredClone,
    navigator: { clipboard: { writeText: async () => {} } },
    fetch,
    requestAnimationFrame: () => 1,
    setTimeout,
    clearTimeout,
    buildPack: async () => ({ zip: new Uint8Array([1]), problems: [] }),
    enginesFrom: () => ({
      makeSheet: (r) => ({
        meta: { cell: r.size, rows: [{ y: 0, fps: 4, frames: 1 }] },
        rgba: new Uint8Array(r.size[0] * r.size[1] * 4),
        width: r.size[0],
        height: r.size[1],
      }),
    }),
    GODOT_FILES: [],
    kindOf: (r) => r.kind,
    MAX_ITEMS: 30,
    problemOf: async (r) => (r.bad ? "bad recipe" : ""),
    parseAIAnswer,
    exportRecipe: () => ({}),
    drawLit: () => {},
    sheet: {}, report: {}, build: {}, view: {}, model: {}, render: {}, sfx: {},
    buildPrompt: () => "prompt",
    kitUrl: async (p) => p,
    turnGif: () => {},
  };
  let src = fs.readFileSync(path.join(root, "site", "studio.js"), "utf8");
  src = src.replace(/^import\s+.*?from\s+"[^"]+";\s*$/gm, "");
  // Studio declares lazy engines with a bare `let sheet, report, ...;` and
  // fills them in loadEngines(). The test already passes those names in, so
  // drop a bare let line when every name on it is supplied by the sandbox.
  src = src.replace(/^\s*let\s+([A-Za-z_$][\w$]*(?:\s*,\s*[A-Za-z_$][\w$]*)*);\s*$/gm, (m, names) =>
    names.split(",").map((s) => s.trim()).every((n) => n in sandbox) ? "" : m);
  const keys = Object.keys(sandbox);
  const fn = new Function(...keys, `"use strict";\n${src}`);
  fn(...keys.map((k) => sandbox[k]));
  await waitFor(() => doc.getElementById("status").textContent === "Pixel art ready.", "example pixel ready");
  return { doc, urls };
}

test("Studio shows the four-step handoff and links to Ghost Chat", async () => {
  const { doc } = await setupStudio();
  assertFourSteps(doc);
  assert.equal(doc.getElementById("answer").getAttribute("placeholder"), "3. Paste the answer here");
});

test("Studio rejects a copied instruction and clears the old preview", async () => {
  const { doc } = await setupStudio();
  const view = doc.getElementById("view");
  assert.equal(view.hidden, false, "example preview is showing before the error");
  assert.equal(doc.getElementById("add").disabled, false);
  const pre = parseAIAnswer(instructionText);
  assert.equal(pre.reason, "instruction", "fixture text is recognised by the shared parser");
  doc.getElementById("answer").value = instructionText;
  await doc.getElementById("use").click();
  const status = doc.getElementById("status");
  assert.equal(status.textContent, COPIED_INSTRUCTION_MESSAGE);
  assert.match(status.className, /error/);
  assert.equal(view.hidden, true, "old preview canvas is hidden");
  assert.ok(view.cleared > 0, "old pixels were wiped from the canvas");
  assert.equal(doc.getElementById("about").textContent, "");
  assert.equal(doc.getElementById("add").disabled, true);
  assert.equal(doc.getElementById("audio").hidden, true);
});

test("Studio clears the preview on unreadable text and a bad recipe, then recovers", async () => {
  const { doc } = await setupStudio();
  const view = doc.getElementById("view");
  const status = doc.getElementById("status");
  const answer = doc.getElementById("answer");
  const use = doc.getElementById("use");
  const valid = `Here is your recipe:\n\`\`\`json\n${JSON.stringify(pixelRecipe)}\n\`\`\``;

  answer.value = "not json at all";
  await use.click();
  assert.equal(status.textContent, "I could not read a recipe there. Paste the whole answer of your AI.");
  assert.equal(view.hidden, true, "old preview is hidden after unreadable text");
  assert.equal(doc.getElementById("add").disabled, true);

  answer.value = valid;
  await use.click();
  await waitFor(() => status.textContent === "Pixel art ready.", "valid answer builds again");
  assert.equal(view.hidden, false);
  assert.equal(doc.getElementById("add").disabled, false);
  assert.ok(doc.getElementById("about").textContent.startsWith("8 x 8 px"));

  answer.value = JSON.stringify({ kind: "pixel", name: "bad", bad: true });
  await use.click();
  await waitFor(() => status.textContent.includes("bad recipe"), "validation error");
  assert.equal(view.hidden, true, "old preview is hidden after a bad recipe");
  assert.equal(doc.getElementById("add").disabled, true);
  assert.match(status.className, /error/);

  answer.value = valid;
  await use.click();
  await waitFor(() => status.textContent === "Pixel art ready.", "recovers after the error");
  assert.equal(view.hidden, false);
  assert.equal(doc.getElementById("add").disabled, false);
});
