// Music panel controls for audio/index.html.
export function setupMusicUi(doc, deps) {
  const { state, askWorker, setStatus, drawWaveTo, initialMusic } = deps;
  const $ = (id) => doc.getElementById(id);
  const music = { style: "synthwave", mood: "dark", tempo: 104, length: 40, seed: 7, loop: false, chords: 4, ...(initialMusic || {}) };
  state.music = music; state.musicWav = null;
  $("music-tempo").value = String(music.tempo); $("out-music-tempo").textContent = String(music.tempo);
  $("music-length").value = String(music.length); $("out-music-length").textContent = String(music.length);
  $("music-seed").value = String(music.seed);
  for (const [groupId, attr, key] of [["style-group", "style", "style"], ["mood-group", "mood", "mood"], ["chords-group", "chords", "chords"]]) {
    $(groupId).querySelectorAll(".seg-btn").forEach((b) => {
      const on = String(b.dataset[attr]) === String(music[key]);
      b.classList.toggle("active", on); b.setAttribute("aria-pressed", String(on));
    });
  }
  const segPick = (groupId, attr, key, coerce = (v) => v) => {
    const box = $(groupId);
    box.querySelectorAll(".seg-btn").forEach((b) => b.addEventListener("click", () => {
      music[key] = coerce(b.dataset[attr]);
      box.querySelectorAll(".seg-btn").forEach((x) => { const on = x === b; x.classList.toggle("active", on); x.setAttribute("aria-pressed", String(on)); });
    }));
  };
  segPick("style-group", "style", "style"); segPick("mood-group", "mood", "mood"); segPick("chords-group", "chords", "chords", Number);
  $("music-tempo").addEventListener("input", (e) => { music.tempo = Number(e.target.value); $("out-music-tempo").textContent = String(music.tempo); });
  $("music-length").addEventListener("input", (e) => { music.length = Number(e.target.value); $("out-music-length").textContent = String(music.length); });
  $("music-seed").addEventListener("change", (e) => { music.seed = Math.max(0, Math.floor(Number(e.target.value) || 0)); e.target.value = String(music.seed); });
  const setLoopMode = (loop) => {
    music.loop = loop;
    $("music-song-btn").classList.toggle("active", !loop); $("music-song-btn").setAttribute("aria-pressed", String(!loop));
    $("music-loop-btn").classList.toggle("active", loop); $("music-loop-btn").setAttribute("aria-pressed", String(loop));
    $("music-info").textContent = loop ? "Seamless loop: whole bars at this tempo (your length rounds to the nearest bar), echo of the end folded into the start. No gap, no click." : "Sections: intro, verse, chorus, break, chorus, outro. Loop folds the echo of the end into the start.";
  };
  $("music-song-btn").addEventListener("click", () => setLoopMode(false));
  $("music-loop-btn").addEventListener("click", () => setLoopMode(true));
  $("music-seed-random-btn").addEventListener("click", () => {
    const arr = new Uint32Array(1); crypto.getRandomValues(arr);
    music.seed = arr[0] % 100000; $("music-seed").value = String(music.seed);
  });
  const recipeOf = () => ({ kind: "music", style: music.style, tempo: music.tempo, mood: music.mood, seed: music.seed, loop: music.loop, length: music.length, ...(music.chords === 6 ? { chords: 6 } : {}) });
  const make = async () => {
    $("make-music-btn").disabled = true; setStatus(`Making ${music.style} (${music.mood}, ${music.tempo} BPM)...`);
    const recipe = recipeOf();
    const res = await askWorker(recipe);
    $("make-music-btn").disabled = false;
    if (!res.ok) { setStatus(res.error, true); return res; }
    state.wav = res.wav; state.L = res.L; state.R = res.R; state.musicWav = res.wav;
    state.musicRecipeKey = JSON.stringify(recipe);
    drawWaveTo(res.L, res.R);
    try {
      if (!state.ctx) state.ctx = new (window.AudioContext || window.webkitAudioContext)();
      if (state.ctx.state === "suspended") await state.ctx.resume();
      const audioBuf = await state.ctx.decodeAudioData(res.wav.buffer.slice(res.wav.byteOffset, res.wav.byteOffset + res.wav.byteLength));
      if (state.source) { try { state.source.stop(); } catch { /* already stopped */ } }
      const src = state.ctx.createBufferSource(); src.buffer = audioBuf; src.loop = music.loop; src.connect(state.ctx.destination); src.start();
      state.source = src;
      setStatus(`Playing music (${music.mood} minor, ${music.tempo} BPM, ${res.duration.toFixed(2)} s)`);
      window.__lastMusic = { duration: audioBuf.duration, frames: res.frames, loop: music.loop };
    } catch (err) { setStatus(`Music rendered, audio failed: ${err.message || err}.`, true); }
    return res;
  };
  if (initialMusic && typeof initialMusic.loop === "boolean") {
    $("music-song-btn").classList.toggle("active", !music.loop); $("music-song-btn").setAttribute("aria-pressed", String(!music.loop));
    $("music-loop-btn").classList.toggle("active", music.loop); $("music-loop-btn").setAttribute("aria-pressed", String(music.loop));
  }
  $("make-music-btn").addEventListener("click", make);
  $("music-download-btn").addEventListener("click", async () => {
    const recipe = recipeOf(), key = JSON.stringify(recipe);
    let wav = state.musicWav && state.musicRecipeKey === key ? state.musicWav : null;
    if (!wav) {
      $("music-download-btn").disabled = true;
      const res = await askWorker(recipe);
      $("music-download-btn").disabled = false;
      if (!res.ok) { setStatus(res.error, true); return; }
      wav = state.musicWav = res.wav; state.musicRecipeKey = key; state.L = res.L; state.R = res.R; drawWaveTo(res.L, res.R);
    }
    const url = URL.createObjectURL(new Blob([wav], { type: "audio/wav" }));
    const a = doc.createElement("a"); a.href = url; a.download = `${music.style}-${music.mood}-${music.tempo}bpm-seed-${music.seed}${music.loop ? "-loop" : ""}.wav`;
    doc.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  });
}
