// Template gallery for audio/templates.html.
// One card per template: render on tap (no WAV files shipped), waveform, recipe, prompt and code.
import { TEMPLATES, webCodeExample, godotCodeExample, templatePrompt } from "./templates.mjs";
import { render } from "./render.mjs";

const AQUA = "#62d4c8";
const KHAKI = "#d6c48f";
const FAINT = "#365e5d";

/** Draw left/right peaks as mirrored bars (aqua = left, khaki = right). */
function drawWave(canvas, L, R) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = canvas.getBoundingClientRect();
  const cssW = Math.max(120, Math.round(rect.width || 300));
  const cssH = Math.max(48, Math.round(rect.height || 84));
  const w = Math.round(cssW * dpr);
  const h = Math.round(cssH * dpr);
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const g = canvas.getContext("2d");
  if (!g) return;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, w, h);
  g.fillStyle = "#0e2224";
  g.fillRect(0, 0, w, h);
  g.fillStyle = FAINT;
  g.fillRect(0, Math.floor(h / 2), w, Math.max(1, Math.round(dpr)));
  if (!L || !L.length) return;
  const cols = Math.max(1, Math.floor(cssW / 3));
  const barW = w / cols;
  const step = L.length / cols;
  const half = h / 2;
  for (let i = 0; i < cols; i += 1) {
    const a = Math.floor(i * step);
    const b = Math.min(L.length, Math.max(a + 1, Math.floor((i + 1) * step)));
    let lPeak = 0;
    let rPeak = 0;
    for (let j = a; j < b; j += 1) {
      const lv = Math.abs(L[j] ?? 0);
      const rv = Math.abs(R[j] ?? 0);
      if (lv > lPeak) lPeak = lv;
      if (rv > rPeak) rPeak = rv;
    }
    const x = i * barW;
    g.fillStyle = AQUA;
    const lh = Math.max(1, lPeak * (half - 3) * dpr);
    g.fillRect(x + barW * 0.15, half - lh, Math.max(1, barW * 0.7), lh);
    g.fillStyle = KHAKI;
    const rh = Math.max(1, rPeak * (half - 3) * dpr);
    g.fillRect(x + barW * 0.15, half, Math.max(1, barW * 0.7), rh);
  }
}

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

let audioCtx = null;
let currentSource = null;

async function copyText(text, btn, label, statusEl) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
    } else {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      if (!ok) throw new Error("copy command refused");
    }
    btn.textContent = "Copied!";
    clearTimeout(btn._copyTimer);
    btn._copyTimer = setTimeout(() => { btn.textContent = label; }, 1400);
  } catch (err) {
    if (statusEl) {
      statusEl.textContent = "Clipboard is blocked here. The text is on the card, so you can copy it by hand.";
      statusEl.classList.add("error");
    }
    void err;
  }
}

function stopPrevious() {
  if (!currentSource) return;
  try { currentSource.stop(); } catch { /* already stopped */ }
  try { currentSource.disconnect(); } catch { /* not connected */ }
  currentSource = null;
}

function makeCard(t) {
  const card = el("article", "tpl-card");
  card.dataset.id = t.id;

  const head = el("div", "tpl-head");
  // A card is one short row; a tap on the name opens it and closes the others.
  const name = el("button", "tpl-name", t.name);
  name.type = "button";
  name.setAttribute("aria-expanded", "false");
  const title = el("h3");
  title.appendChild(name);
  head.appendChild(title);
  card.appendChild(head);
  const body = el("div", "tpl-body");
  body.hidden = true;

  const canvas = el("canvas", "wave-canvas");
  canvas.width = 300;
  canvas.height = 84;
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", `Waveform of ${t.name}`);
  body.appendChild(canvas);

  const status = el("p", "tpl-status", "");
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  card.appendChild(status);

  const buttons = el("div", "tpl-buttons");

  const playBtn = el("button", "tpl-play", "Play");
  playBtn.type = "button";
  const changeBtn = el("button", "tpl-change", "Change it");
  changeBtn.type = "button";
  const downloadBtn = el("button", "tpl-download", "Download WAV");
  downloadBtn.type = "button";
  const promptBtn = el("button", "tpl-copy-prompt", "Copy prompt");
  promptBtn.type = "button";
  const codeBtn = el("button", "tpl-copy-code", "Copy code");
  codeBtn.type = "button";
  head.appendChild(playBtn);
  buttons.append(changeBtn, downloadBtn, promptBtn, codeBtn);
  body.appendChild(buttons);

  const prompt = el("p", "tpl-prompt", t.prompt);
  body.appendChild(prompt);

  const details = el("details", "tpl-recipe");
  details.appendChild(el("summary", null, "Recipe (JSON)"));
  const json = el("pre", "tpl-recipe-json", JSON.stringify(t.recipe));
  details.appendChild(json);
  body.appendChild(details);

  const tabs = el("div", "tpl-code-tabs");
  const examples = { web: webCodeExample(t), godot: godotCodeExample(t) };
  const tabFor = {};
  for (const key of ["web", "godot"]) {
    const label = key === "web" ? "Web game code" : "Godot code";
    const tab = el("button", "tpl-tab", label);
    tab.type = "button";
    tab.addEventListener("click", () => showCode(key));
    tabFor[key] = tab;
    tabs.appendChild(tab);
  }
  body.appendChild(tabs);
  const codePre = el("pre", "tpl-code");
  body.appendChild(codePre);
  card.appendChild(body);
  let active = "web";
  function showCode(which) {
    active = which;
    codePre.textContent = examples[which];
    for (const key of ["web", "godot"]) {
      tabFor[key].classList.toggle("active", key === which);
      tabFor[key].setAttribute("aria-pressed", String(key === which));
    }
  }
  showCode("web");

  let lastResult = null;
  let busy = false;

  async function ensureRendered() {
    if (lastResult && lastResult.ok) return lastResult;
    const res = render(t.recipe);
    if (!res.ok) {
      status.textContent = res.error || "Could not render this recipe.";
      status.classList.add("error");
      return res;
    }
    lastResult = res;
    drawWave(canvas, res.L, res.R);
    return res;
  }

  async function play() {
    if (busy) return;
    busy = true;
    stopPrevious();
    playBtn.disabled = true;
    playBtn.textContent = "Making ...";
    status.classList.remove("error");
    status.textContent = "Making ...";
    try {
      // Let the browser paint "Making ..." before the song renders.
      await new Promise((resolve) => setTimeout(resolve, 16));
      const res = await ensureRendered();
      if (!res || !res.ok) {
        playBtn.textContent = "Play";
        status.textContent = (res && res.error) || "Could not render this recipe.";
        status.classList.add("error");
        return;
      }
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) throw new Error("This browser has no Web Audio support.");
      if (!audioCtx) audioCtx = new Ctor();
      if (audioCtx.state === "suspended") await audioCtx.resume();
      const buf = res.wav.buffer.slice(res.wav.byteOffset, res.wav.byteOffset + res.wav.byteLength);
      const audioBuf = await audioCtx.decodeAudioData(buf);
      stopPrevious();
      const src = audioCtx.createBufferSource();
      src.buffer = audioBuf;
      src.connect(audioCtx.destination);
      currentSource = src;
      src.onended = () => { if (currentSource === src) currentSource = null; };
      src.start();
      playBtn.textContent = "Play";
      status.textContent = `Playing ${t.name} (${(res.duration ?? audioBuf.duration).toFixed(2)} s)`;
      const prev = (window.__cometTemplateState && window.__cometTemplateState.playedCount) || 0;
      window.__cometTemplateState = { lastPlayedId: t.id, playedCount: prev + 1 };
    } catch (err) {
      playBtn.textContent = "Play";
      status.textContent = `Sound rendered, but audio playback failed: ${err && err.message ? err.message : err}`;
      status.classList.add("error");
    } finally {
      busy = false;
      playBtn.disabled = false;
    }
  }

  playBtn.addEventListener("click", () => { play(); });

  name.addEventListener("click", async () => {
    const open = body.hidden;
    for (const other of document.querySelectorAll(".tpl-body")) other.hidden = true;
    for (const other of document.querySelectorAll(".tpl-name")) other.setAttribute("aria-expanded", "false");
    body.hidden = !open;
    name.setAttribute("aria-expanded", String(open));
    if (!open) return;
    await new Promise((resolve) => setTimeout(resolve, 16)); // open first, then make the sound
    const res = await ensureRendered(); // its wave is drawn only now, when somebody looks
    if (res.ok) drawWave(canvas, res.L, res.R);
  });

  changeBtn.addEventListener("click", () => {
    const param = t.kindGroup === "music" ? "music" : "template";
    window.location.href = `./index.html?${param}=${encodeURIComponent(t.id)}`;
  });

  downloadBtn.addEventListener("click", async () => {
    status.classList.remove("error");
    downloadBtn.disabled = true;
    const label = "Download WAV";
    downloadBtn.textContent = "Making ...";
    try {
      await new Promise((resolve) => setTimeout(resolve, 16));
      const res = await ensureRendered();
      if (!res || !res.ok) {
        status.textContent = (res && res.error) || "Could not render this recipe.";
        status.classList.add("error");
        return;
      }
      const blob = new Blob([res.wav], { type: "audio/wav" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${t.id}.wav`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      status.textContent = `Saved ${t.id}.wav`;
    } finally {
      downloadBtn.disabled = false;
      downloadBtn.textContent = label;
    }
  });

  promptBtn.addEventListener("click", () => {
    copyText(templatePrompt(t), promptBtn, "Copy prompt", status);
  });

  codeBtn.addEventListener("click", () => {
    copyText(examples[active], codeBtn, "Copy code", status);
  });

  return card;
}

function renderAll() {
  const soundMount = document.getElementById("sound-templates");
  const musicMount = document.getElementById("music-templates");
  if (!soundMount || !musicMount) return;
  const sounds = TEMPLATES.filter((t) => t.kindGroup === "sound");
  const music = TEMPLATES.filter((t) => t.kindGroup === "music");
  for (const t of [...sounds, ...music]) (t.kindGroup === "sound" ? soundMount : musicMount).appendChild(makeCard(t));
  window.__cometTemplatesReady = true;
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", renderAll);
  else renderAll();
}
