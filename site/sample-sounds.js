// The four sounds of the game sample, each made of the kit's own sound recipes (audio/) in layers.
// cut: seconds of the layer that are used, faded out. peak: how loud the finished sound may be.
export const SOUNDS = {
  swing: { peak: 0.35, layers: [
    { recipe: { kind: "wind", strength: 0.8, whistle: 0.55, length: 1, seed: 611 }, gain: 1, at: 0, cut: 0.15 },
    { recipe: { kind: "footstep", surface: "grass", weight: 0.3, grit: 0.8, length: 0.12, seed: 612 }, gain: 0.3, at: 0.02, cut: 0.1 },
  ] },
  miss: { peak: 0.24, layers: [
    { recipe: { kind: "wind", strength: 0.35, whistle: 0.2, length: 1, seed: 621 }, gain: 1, at: 0.03, cut: 0.26 },
    { recipe: { kind: "wind", strength: 0.6, whistle: 0.7, length: 1, seed: 622 }, gain: 0.35, at: 0.08, cut: 0.18 },
  ] },
  hit: { peak: 0.85, layers: [
    { recipe: { kind: "footstep", surface: "wood", weight: 1, grit: 0.7, length: 0.2, seed: 631 }, gain: 1, at: 0, cut: 0.2 },
    { recipe: { kind: "explosion", size: 0.2, length: 0.5, rumble: 0.3, seed: 632 }, gain: 0.7, at: 0, cut: 0.3 },
  ] },
  block: { peak: 0.65, layers: [
    { recipe: { kind: "shield", metal: 710, clang: 0.85, tail: 0.18, length: 0.4, seed: 641 }, gain: 1, at: 0, cut: 0.36 },
    { recipe: { kind: "footstep", surface: "stone", weight: 0.5, grit: 0.4, length: 0.1, seed: 642 }, gain: 0.6, at: 0, cut: 0.09 },
  ] },
};

/** Which sound an event of the fight makes, or null. */
export function cueFor(event) {
  if (event.type === "swing") return "swing";
  return event.type === "contact" ? event.outcome : null;
}

/** Mix the layers into { L, R, sampleRate }. render: the one from audio/render.mjs. */
export function mixSound({ layers, peak }, render) {
  const made = layers.map((layer) => ({ ...layer, out: render(layer.recipe) }));
  const bad = made.find((m) => !m.out.ok);
  if (bad) throw new Error(bad.out.error);
  const sampleRate = made[0].out.sampleRate;
  const count = (seconds) => Math.round(seconds * sampleRate);
  const length = Math.max(...made.map((m) => count(m.at + m.cut)));
  const L = new Float32Array(length), R = new Float32Array(length);
  for (const { out, gain, at, cut } of made) {
    const start = count(at), used = Math.min(count(cut), out.L.length), fade = used * 0.4, rise = count(0.003);
    for (let i = 0; i < used; i += 1) {
      const volume = gain * Math.min(1, i / rise, (used - 1 - i) / fade);
      L[start + i] += out.L[i] * volume;
      R[start + i] += out.R[i] * volume;
    }
  }
  const loudest = [L, R].reduce((high, side) => side.reduce((m, v) => Math.max(m, Math.abs(v)), high), 0);
  for (const side of [L, R]) for (let i = 0; i < length; i += 1) side[i] *= peak / (loudest || 1);
  return { L, R, sampleRate };
}
