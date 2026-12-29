// audio/pick.html: play three choices for each sound, keep one, save its WAV.
import { render } from "./render.mjs";
import { CHOICES, STORAGE_KEY, readPicks } from "./pick_sounds.mjs";

const list = document.getElementById("sounds");
const status = document.getElementById("status");
let picks = {};
try { picks = readPicks(localStorage.getItem(STORAGE_KEY)); } catch { /* private mode: fine */ }
const made = new Map();
let context = null, playing = null;

function sound(option) {
  if (!made.has(option)) made.set(option, render(option.recipe));
  return made.get(option);
}

function play(option) {
  const out = sound(option);
  if (!out.ok) { status.textContent = out.error; return; }
  context ??= new AudioContext();
  context.resume();
  const buffer = context.createBuffer(2, out.L.length, out.sampleRate);
  buffer.copyToChannel(out.L, 0);
  buffer.copyToChannel(out.R, 1);
  playing?.stop();
  playing = context.createBufferSource();
  playing.buffer = buffer;
  playing.connect(context.destination);
  playing.start();
  status.textContent = `Playing: ${option.name}`;
}

function button(text, label, onClick) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "btn";
  b.textContent = text;
  b.setAttribute("aria-label", label);
  b.addEventListener("click", onClick);
  return b;
}

for (const [key, { title, options }] of Object.entries(CHOICES)) {
  const card = document.createElement("section");
  card.className = "card";
  card.innerHTML = `<h2>${title}</h2>`;
  const keeps = [];
  const mark = () => keeps.forEach((b, i) => {
    b.setAttribute("aria-pressed", String(picks[key] === i));
    b.textContent = picks[key] === i ? "Picked" : "Pick";
  });
  options.forEach((option, i) => {
    const row = document.createElement("div");
    row.className = "row";
    const keep = button("Pick", `Pick ${option.name} for ${title}`, () => {
      picks[key] = i;
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(picks)); } catch { /* private mode: fine */ }
      mark();
      status.textContent = `${title}: ${option.name} picked.`;
    });
    keeps.push(keep);
    const save = button("WAV", `Save ${option.name} as WAV`, () => {
      const url = URL.createObjectURL(new Blob([sound(option).wav], { type: "audio/wav" }));
      Object.assign(document.createElement("a"), { href: url, download: `${key}.wav` }).click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
    row.append(button(`▶ ${option.name}`, `Play ${option.name}`, () => play(option)), keep, save);
    card.append(row);
  });
  mark();
  list.append(card);
}
status.textContent = "Tap a name to hear it.";
