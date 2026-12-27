// DOM helpers for setting sliders and the waveform picture.
const LABELS = {
  weight: "Weight", material: "Material", swing: "Swing speed", ring: "Ring length",
  power: "Power", punch: "Punch", decay: "Tail length", echo: "Echo",
  pitch: "Pitch", sparkle: "Sparkle", surface: "Surface", grit: "Grit",
  slide: "Pitch rise", spring: "Boing wobble", size: "Size", rumble: "Rumble",
  length: "Length (s)", click: "Click snap", creak: "Creak", close: "Door slam",
  intensity: "Intensity", drop: "Drops vs hiss", whoosh: "Whoosh", tone: "Base tone",
};
export const longName = (k) => LABELS[k] || k.charAt(0).toUpperCase() + k.slice(1);

export function drawWave(c, L, R) {
  const ctx = c.getContext("2d");
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(300, Math.floor(c.clientWidth * dpr)), h = Math.round(180 * dpr);
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  ctx.fillStyle = "#0d1117"; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = "#2b3546"; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke();
  if (!L || !L.length) return;
  const mid = h / 2, amp = h * 0.45;
  ctx.strokeStyle = "#f2b544"; ctx.lineWidth = Math.max(1, dpr);
  ctx.beginPath();
  for (let x = 0; x < w; x += 1) {
    const a = Math.floor(x * L.length / w), b = Math.max(a + 1, Math.floor((x + 1) * L.length / w));
    let lo = 1, hi = -1;
    for (let i = a; i < b && i < L.length; i += 1) { const v = (L[i] + (R ? R[i] : 0)) * 0.5; if (v < lo) lo = v; if (v > hi) hi = v; }
    ctx.moveTo(x + 0.5, mid - hi * amp); ctx.lineTo(x + 0.5, mid - lo * amp);
  }
  ctx.stroke();
}

export function buildSliders(box, spec, values, longest, onPreview, onPlay) {
  const doc = box.ownerDocument;
  box.replaceChildren();
  for (const [key, rule] of Object.entries(spec.p)) {
    if (key === "length") continue;
    if (rule.type === "enum") {
      const wrap = doc.createElement("div"); wrap.className = "field";
      const lab = doc.createElement("div"); lab.className = "field-label"; lab.textContent = longName(key);
      const seg = doc.createElement("div"); seg.className = "seg"; seg.setAttribute("role", "group"); seg.setAttribute("aria-label", lab.textContent);
      for (const opt of rule.values) {
        const b = doc.createElement("button"); b.type = "button"; b.textContent = opt.charAt(0).toUpperCase() + opt.slice(1);
        b.dataset.setting = key; b.dataset.value = opt;
        b.className = "seg-btn" + (values[key] === opt ? " active" : "");
        b.setAttribute("aria-pressed", String(values[key] === opt));
        b.addEventListener("click", () => { values[key] = opt; buildSliders(box, spec, values, longest, onPreview, onPlay); onPlay(); });
        seg.appendChild(b);
      }
      wrap.append(lab, seg); box.appendChild(wrap);
    } else {
      box.appendChild(makeSlider(doc, key, rule.min, rule.max, Math.abs(rule.max - rule.min) > 20 ? 1 : 0.01, values, onPreview, onPlay));
    }
  }
  box.appendChild(makeSlider(doc, "length", spec.len[0], Math.min(spec.len[1], longest), 0.01, values, onPreview, onPlay));
}

function makeSlider(doc, key, min, max, step, values, onPreview, onPlay) {
  const wrap = doc.createElement("label"); wrap.className = "field";
  const row = doc.createElement("div"); row.className = "field-label";
  const name = doc.createElement("span"); name.textContent = longName(key);
  const out = doc.createElement("output"); out.id = `out-${key}`; out.textContent = Number(values[key]).toFixed(step < 1 ? 2 : 0);
  row.append(name, out);
  const input = doc.createElement("input");
  input.type = "range"; input.min = String(min); input.max = String(max); input.step = String(step);
  input.value = String(values[key]); input.id = `in-${key}`; input.dataset.setting = key;
  input.setAttribute("aria-label", longName(key));
  input.addEventListener("input", () => {
    values[key] = Number(input.value);
    out.textContent = values[key].toFixed(step < 1 ? 2 : 0);
    onPreview();
  });
  input.addEventListener("change", () => { onPlay(); });
  wrap.append(row, input);
  return wrap;
}
