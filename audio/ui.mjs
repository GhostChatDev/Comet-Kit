// Browser UI controller for audio/index.html. Rendering runs in audio/worker.mjs.
import { SPECS, KINDS } from "./sfx.mjs";
import { buildPrompt } from "./prompt.mjs";
import { drawWave, buildSliders } from "./controls.mjs";
import { setupMusicUi } from "./music_ui.mjs";
import { TEMPLATES } from "./templates.mjs";

const TITLE = (k) => k.charAt(0).toUpperCase() + k.slice(1);
const LONGEST = { sword: 2.5, gun: 2.5, coin: 2.5, footstep: 1.2, jump: 2.2, magic: 4, door: 4, explosion: 5, button: 0.2, rain: 8, wind: 8, thunder: 8 };
const DEFAULT_LEN = { sword: 1.1, gun: 0.7, coin: 0.7, footstep: 0.22, jump: 0.55, magic: 1.4, door: 1.5, explosion: 1.8, button: 0.08, rain: 3, wind: 3, thunder: 3.2 };
const longestOf = (kind) => LONGEST[kind] ?? SPECS[kind].len[1], usualOf = (kind) => DEFAULT_LEN[kind] ?? SPECS[kind].p.length?.def ?? Math.min(1.2, SPECS[kind].len[1]);

export function startUi(doc = document, WorkerCtor = Worker) {
  const $ = (id) => doc.getElementById(id);
  const state = { kind: "sword", seed: 7, values: {}, wav: null, L: null, R: null, ctx: null, source: null, job: 0, playedCount: 0 };
  for (const [k, r] of Object.entries(SPECS.sword.p)) state.values[k] = r.def;
  state.values.length = DEFAULT_LEN.sword;

  const worker = new WorkerCtor("./worker.mjs", { type: "module" });
  const pending = new Map();
  worker.onmessage = (e) => {
    const msg = e.data || {}, entry = pending.get(msg.id);
    if (!entry) return;
    pending.delete(msg.id); entry(msg);
  };
  worker.onerror = (e) => setStatus(`Worker error: ${e.message || "sound worker failed"}.`, true);
  const askWorker = (recipe) => new Promise((resolve) => {
    const id = ++state.job;
    pending.set(id, resolve);
    worker.postMessage({ id, recipe });
  });

  const currentRecipe = () => ({ kind: state.kind, seed: state.seed, ...state.values });
  function setStatus(text, isError = false) {
    const el = $("audio-status"); el.textContent = text; el.classList.toggle("error", isError);
  }
  const refreshPanel = () => {
    $("recipe-json").textContent = JSON.stringify(currentRecipe());
    buildSliders($("sliders"), SPECS[state.kind], state.values, longestOf(state.kind), previewOnly, play);
  };

  async function copyText(text, btn, label) {
    try {
      if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(text);
      else {
        const ta = doc.createElement("textarea");
        ta.value = text; doc.body.appendChild(ta); ta.select();
        doc.execCommand("copy"); ta.remove();
      }
      btn.textContent = "Copied!";
      setTimeout(() => { btn.textContent = label; }, 1400);
    } catch {
      setStatus("Clipboard is blocked here. Your recipe is shown in the recipe box.", true);
    }
  }

  let previewTimer = null;
  function previewOnly() {
    clearTimeout(previewTimer);
    $("recipe-json").textContent = JSON.stringify(currentRecipe());
    previewTimer = setTimeout(async () => {
      const res = await askWorker(currentRecipe());
      if (res.ok) drawWave($("wave-canvas"), res.L, res.R);
    }, 60);
  }

  async function play() {
    $("recipe-json").textContent = JSON.stringify(currentRecipe());
    setStatus(`Making ${state.kind}...`);
    const recipe = currentRecipe(), res = await askWorker(recipe);
    if (!res.ok) { setStatus(res.error, true); return res; }
    state.wav = res.wav; state.wavKey = JSON.stringify(recipe); state.L = res.L; state.R = res.R;
    drawWave($("wave-canvas"), res.L, res.R);
    try {
      if (!state.ctx) state.ctx = new (window.AudioContext || window.webkitAudioContext)();
      if (state.ctx.state === "suspended") await state.ctx.resume();
      const audioBuf = await state.ctx.decodeAudioData(res.wav.buffer.slice(res.wav.byteOffset, res.wav.byteOffset + res.wav.byteLength));
      if (state.source) { try { state.source.stop(); } catch { /* already stopped */ } }
      const src = state.ctx.createBufferSource();
      src.buffer = audioBuf; src.connect(state.ctx.destination); src.start();
      state.source = src; state.playing = state.kind;
      state.playedCount += 1;
      setStatus(`Playing ${TITLE(state.kind)} · seed ${state.seed} · ${audioBuf.duration.toFixed(2)} s`);
      window.__lastPlayed = { kind: state.kind, duration: audioBuf.duration, playedCount: state.playedCount };
    } catch (err) {
      setStatus(`Sound rendered, but audio output failed: ${err.message || err}.`, true);
    }
    return res;
  }

  function selectKind(kind, autoPlay = true) {
    state.kind = kind; state.values = {};
    for (const [k, r] of Object.entries(SPECS[kind].p)) state.values[k] = r.def;
    state.values.length = usualOf(kind);
    doc.querySelectorAll(".sound-btn").forEach((b) => {
      const on = b.dataset.kind === kind;
      b.classList.toggle("active", on); b.setAttribute("aria-pressed", String(on));
    });
    $("selected-title").textContent = TITLE(kind);
    refreshPanel();
    if (autoPlay) play(); else previewOnly();
  }

  const grid = $("sound-grid");
  for (const kind of KINDS) {
    const b = doc.createElement("button");
    b.type = "button"; b.className = "sound-btn" + (kind === state.kind ? " active" : "");
    b.dataset.kind = kind; b.textContent = TITLE(kind);
    b.setAttribute("aria-pressed", String(kind === state.kind));
    b.addEventListener("click", () => selectKind(kind, true));
    grid.appendChild(b);
  }

  $("surprise-btn").addEventListener("click", () => {
    const arr = new Uint32Array(1); crypto.getRandomValues(arr);
    state.seed = arr[0] % 100000; play();
  });
  $("play-btn").addEventListener("click", () => play());
  $("download-btn").addEventListener("click", async () => {
    // The file is always the sound of the sliders, also when another one was played last.
    const recipe = currentRecipe(), key = JSON.stringify(recipe);
    if (!state.wav || state.wavKey !== key) {
      const res = await askWorker(recipe);
      if (!res.ok) { setStatus(res.error, true); return; }
      state.wav = res.wav; state.wavKey = key;
    }
    const blob = new Blob([state.wav], { type: "audio/wav" });
    const url = URL.createObjectURL(blob);
    const a = doc.createElement("a"); a.href = url; a.download = `${recipe.kind}-seed-${recipe.seed}.wav`;
    doc.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  });
  $("copy-recipe-btn").addEventListener("click", (e) => copyText(JSON.stringify(currentRecipe(), null, 2), e.currentTarget, "Copy recipe"));
  $("copy-prompt-btn").addEventListener("click", (e) => copyText(buildPrompt(currentRecipe()), e.currentTarget, "Copy prompt for my AI"));
  window.addEventListener("resize", () => { if (state.L) drawWave($("wave-canvas"), state.L, state.R); });
  const params = typeof window !== "undefined" ? new URLSearchParams(window.location.search || "") : new URLSearchParams();
  const musicId = params.get("music");
  const musicTpl = musicId ? TEMPLATES.find((t) => t.id === musicId && t.kindGroup === "music") : null;
  setupMusicUi(doc, { state, askWorker, setStatus, drawWaveTo: (L, R) => drawWave($("wave-canvas"), L, R), initialMusic: musicTpl ? musicTpl.recipe : undefined });
  if (musicTpl) setStatus(`Loaded song template "${musicTpl.name}". Press "Make music" or "Download WAV" to render it.`);
  const templateId = params.get("template");
  const tpl = templateId ? TEMPLATES.find((t) => t.id === templateId && t.kindGroup === "sound") : null;
  if (tpl) {
    const r = tpl.recipe;
    state.kind = r.kind; state.seed = r.seed ?? 0; state.values = {};
    for (const [k, rule] of Object.entries(SPECS[r.kind].p)) state.values[k] = r[k] ?? rule.def;
    if (r.length !== undefined) state.values.length = r.length;
    grid.querySelectorAll(".sound-btn").forEach((b) => {
      const on = b.dataset.kind === state.kind;
      b.classList.toggle("active", on); b.setAttribute("aria-pressed", String(on));
    });
    $("selected-title").textContent = tpl.name;
    refreshPanel(); previewOnly();
    setStatus(`Loaded template "${tpl.name}" from Comet Kit templates.`);
    state.templateId = tpl.id;
  } else if (!musicTpl) {
    selectKind("sword", false);
  }
  return state;
}

if (typeof document !== "undefined" && document.getElementById("sound-grid")) startUi();
