// The last rounds: exact numbers by least squares. Every number that makes the form is changed a little, once, to see how
// the whole picture answers. Then one set of equations says how far to move all of them together. The light stays as it was
// found, so only the form can win, and a leap stays only when the match goes up.
import { LINEAR, solve } from "./find.mjs";

/** The numbers worth moving in a recipe: [{ step, get(recipe), set(recipe, value), low, high, most }]. */
export function numbersOf(recipe) {
  const out = [], add = (step, path, low, high, most = step * 6) => {
    if (typeof path.reduce((o, k) => o?.[k], recipe) !== "number") return;
    out.push({ step, low, high, most, get: (r) => path.reduce((o, k) => o[k], r), set: (r, v) => { path.slice(0, -1).reduce((o, k) => o[k], r)[path.at(-1)] = v; } });
  };
  if (recipe.parts[0].form === "turn") {
    add(0.7, ["pitch"], 0, 60);
    // Nearness instead of distance, because the picture changes evenly with it.
    out.push({ step: 0.12, low: 0.1, high: 3.3, most: 0.8, get: (r) => 1000 / (r.far || 10000), set: (r, v) => { r.far = Math.round(1000 / v); } });
    add(0.3, ["base"], -100, 100);
  }
  recipe.parts.forEach((part, n) => {
    if (part.form === "turn") {
      add(0.25, ["parts", n, "x"], -20, 20);
      part.line.forEach((p, i) => { if (p[0] > 1) add(0.3, ["parts", n, "line", i, 0], 0.3, 200); if (i) add(0.4, ["parts", n, "line", i, 1], 0, 200); });
      if (part.open) { add(0.4, ["parts", n, "open", "wall"], 1, 30); add(0.12, ["parts", n, "open", "lip"], 0.05, 1.2); add(3, ["parts", n, "open", "floor"], 1, part.line.at(-1)[1] - 6); }
    } else if (!part.flat) { add(0.08, ["parts", n, "deep"], 0.3, 3); if (n) add(1, ["parts", n, "z"], -60, 60); }
  });
  (recipe.marks || []).forEach((mark, n) => { mark.band?.forEach((v, k) => { if (v > 0 && v < 199) add(0.4, ["marks", n, "band", k], 0, 199); }); if (mark.rise) add(0.4, ["marks", n, "rise"], -3, 5); });
  return out;
}

// How light each dot looks, evenly to the eye; where nothing of ours is, the wall shows.
const lightness = (r, g, b) => Math.cbrt(0.2126 * r + 0.7152 * g + 0.0722 * b);

/**
 * One leap. `look(recipe)` -> { rgb, cover } of ours. Returns the recipes to try, the boldest first.
 */
export function leap(study, recipe, look, valid) {
  const { picture: { rgba }, wall, wideMask } = study, numbers = numbersOf(recipe), dots = [];
  for (let i = 0; i < wideMask.length; i += 1) if (wideMask[i]) dots.push(i);
  const see = (r) => { const { rgb, cover } = look(r); return Float32Array.from(dots, (i) => (cover[i] ? lightness(rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2]) : lightness(wall[i * 3], wall[i * 3 + 1], wall[i * 3 + 2]))); };
  const want = Float32Array.from(dots, (i) => lightness(LINEAR[rgba[i * 4]], LINEAR[rgba[i * 4 + 1]], LINEAR[rgba[i * 4 + 2]])), now = see(recipe);
  const miss = want.map((v, k) => v - now[k]), trust = miss.map((v) => 1 / (1 + (v / 0.35) ** 2)), used = [], answers = [];
  for (const n of numbers) {
    const next = structuredClone(recipe), from = n.get(recipe);
    let by = from + n.step > n.high ? -n.step : n.step;
    n.set(next, from + by);
    if (!valid(next)) { by = -by; n.set(next, from + by); if (from + by < n.low || !valid(next)) continue; }
    const got = see(next);
    used.push(n);
    answers.push(got.map((v, k) => (v - now[k]) / by * n.step)); // in steps, so that all numbers weigh alike
  }
  const size = used.length, m = Array.from({ length: size }, () => new Float64Array(size + 1));
  for (let a = 0; a < size; a += 1) {
    const p = answers[a];
    for (let b = a; b < size; b += 1) { const q = answers[b]; let s = 0; for (let k = 0; k < p.length; k += 1) s += trust[k] * p[k] * q[k]; m[a][b] = s; m[b][a] = s; }
    let s = 0;
    for (let k = 0; k < p.length; k += 1) s += trust[k] * p[k] * miss[k];
    m[a][size] = s;
  }
  const mean = m.reduce((s, row, a) => s + row[a], 0) / (size || 1);
  const out = [];
  for (const calm of [0.0005, 0.01, 0.1]) {
    const move = solve(m.map((row, a) => { const r = Array.from(row); r[a] += calm * mean + calm * row[a]; return r; }));
    for (const share of [1, 0.5]) {
      const next = structuredClone(recipe);
      used.forEach((n, a) => { const by = Math.max(-n.most, Math.min(n.most, move[a] * n.step * share)); n.set(next, +Math.max(n.low, Math.min(n.high, n.get(recipe) + by)).toFixed(3)); });
      // A profile goes upward; two points that would change places stop where they meet.
      for (const part of next.parts) if (part.form === "turn") part.line.forEach((p, i) => { if (i) p[1] = Math.max(p[1], +(part.line[i - 1][1] + 0.05).toFixed(3)); });
      if (valid(next)) out.push(next);
    }
  }
  return out;
}

/**
 * The very last touch: one number at a time up or down, judged by the match itself (`score(recipe)`), `most` looks at the
 * most. The number that helped most lately comes first. Returns { recipe, total, kept, tried }.
 */
export function nudge(recipe, total, score, valid, most) {
  const numbers = numbersOf(recipe), luck = numbers.map(() => 1), way = numbers.map(() => 1), step = numbers.map((n) => n.step);
  let best = recipe, kept = 0, tried = 0;
  while (tried < most) {
    const k = luck.indexOf(Math.max(...luck)), n = numbers[k];
    if (!n || luck[k] < 0.02) break;
    let won = 0;
    for (const sign of [way[k], -way[k]]) {
      const next = structuredClone(best), value = Math.max(n.low, Math.min(n.high, n.get(best) + sign * step[k]));
      n.set(next, +value.toFixed(3));
      if (!valid(next)) continue;
      tried += 1;
      const got = score(next);
      if (got > total + 0.005) { won = got - total; total = got; best = next; kept += 1; way[k] = sign; break; }
    }
    luck[k] = won ? 0.3 + won * 4 : luck[k] * 0.3;
    step[k] *= won ? 1.2 : 0.5;
  }
  return { recipe: best, total, kept, tried };
}
