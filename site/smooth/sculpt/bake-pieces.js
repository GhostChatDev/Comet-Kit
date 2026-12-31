// The sculpted character as separate solids, each lying over the others: a texel is only ever
// walked to its own solid, so it can never catch another part.
import { bases } from "./bake-base.js";
import { shell, wrapShell, tabardShape, skinShape } from "./bake-forms.js";
import { fine } from "./bake-fine.js";
import { cached } from "./bake-cache.js";

const min = Math.min;
const PLATES = {
  plate: { thick: 0.04, sink: 0.02, bevel: 0.022, trim: 0.007 }, lame1: { thick: 0.056, bevel: 0.016, trim: 0.007 },
  lame2: { thick: 0.047, bevel: 0.014, trim: 0.006 }, lame3: { thick: 0.038, bevel: 0.012, trim: 0.006 },
  small: { thick: 0.038, bevel: 0.016, trim: 0.007 }, bracer: { thick: 0.024, sink: 0.025, bevel: 0.012, trim: 0.005 },
  knee: { thick: 0.032, bevel: 0.02, trim: 0.006 }, greave: { thick: 0.027, sink: 0.025, bevel: 0.012, trim: 0.005 },
};
const STRAPS = { belt: { thick: 0.038, bevel: 0.007 }, strap: { thick: 0.015, bevel: 0.006 }, band: { thick: 0.016, bevel: 0.006 } };
// Rivets: a place inside and the way out; each is set on the surface it sits on.
const RIVETS = {
  plate: [[0.15, 1.45], [0.175, 1.17], [0.07, 1.14], [0.11, 1.44]].flatMap(([x, y]) => [1, -1].flatMap((s) => [[x * s, y, 0, 0, 0, 1], [x * s, y, 0, 0, 0, -1]])),
  lame1: [[0.32, 1.44, 0.06], [0.32, 1.44, -0.08], [0.39, 1.44, -0.01]].map(([x, y, z]) => [x, y, z, x - 0.3, 0.6, z * 4]),
  lame2: [[0.39, 1.355, 0.05], [0.39, 1.355, -0.07]].map(([x, y, z]) => [x, y, z, 0.7, 0.3, z * 5]),
  small: [[-0.33, 1.42, 0.05], [-0.33, 1.42, -0.07], [-0.39, 1.43, -0.01]].map(([x, y, z]) => [x, y, z, -0.7, 0.4, z * 4]),
  knee: [[0.197, 0.575, 0.16, 0, 0, 1], [-0.197, 0.575, 0.16, 0, 0, 1]],
};

function outward(f, [x, y, z, dx, dy, dz]) {
  const l = Math.hypot(dx, dy, dz);
  let p = [x, y, z];
  // From outside inward, for a shell is hollow.
  for (let t = 0.3; t > -0.05; t -= 0.002) {
    p = [x + (dx / l) * t, y + (dy / l) * t, z + (dz / l) * t];
    if (f(...p) < 0) break;
  }
  return p;
}

/** Each piece: { name, kind, F(x,y,z), box, cell, share, region, rivets }. */
export function pieces(which = "fast") {
  const base = bases(), f = (name) => base.get(name)[which];
  const skin = skinShape(cached(f("skin")));
  const out = [];
  const grow = (box, by) => box.map((v, i) => (i < 3 ? v - by : v + by));
  const add = (name, kind, F, box, more) => out.push({ name, kind, F, box, region: more.region || f(name), rivets: [], ...more });
  add("skin", "skin", skin, grow(base.get("skin").box, 0.01), { cell: 0.0095, share: 0.38 });
  const plates = {};
  for (const [name, set] of Object.entries(PLATES)) {
    plates[name] = shell(skin, f(name), set);
    add(name, "steel", plates[name], base.get(name).box, { cell: 0.0062, share: name === "plate" ? 0.1 : 0.028, sign: name === "plate" });
  }
  const wrap = wrapShell(skin, f("wrap"));
  add("wrap", "cloth", wrap, base.get("wrap").box, { cell: 0.0085, share: 0.07 });
  const over = {
    belt: skin,
    strap: (x, y, z) => min(skin(x, y, z), plates.plate(x, y, z)),
    band: skin,
  };
  for (const [name, set] of Object.entries(STRAPS)) {
    const F = shell(over[name], f(name), set);
    add(name, "leather", F, base.get(name).box, { cell: 0.0062, share: 0.03 });
  }
  const legs = (x, y, z) => min(wrap(x, y, z), skin(x, y, z));
  add("tabard", "cloth", tabardShape(f("tabard"), legs), grow(base.get("tabard").box, 0.105), { cell: 0.0058, share: 0.055 });
  add("horn", "horn", f("horn"), base.get("horn").box, { cell: 0.0048, share: 0.065 });
  add("eye", "eye", f("eye"), base.get("eye").box, { cell: 0.0045, share: 0.014 });
  buckle(add, out);
  for (const p of out) {
    p.fine = fine[p.kind];
    p.rivets = (RIVETS[p.name] || []).map((r) => outward(p.F, r));
  }
  return out;
}

/** The belt's buckle and the one on the chest strap: a frame and a tongue of brass. */
function buckle(add, out) {
  for (const [name, on, x, y, w, h] of [["buckle", "belt", 0, 0.995, 0.047, 0.037], ["clasp", "strap", -0.062, 1.174, 0.031, 0.031]]) {
    const host = out.find((p) => p.name === on).F;
    const z = outward(host, [x, y, 0, 0, 0, 1])[2] + 0.004;
    const F = (px, py, pz) => {
      const u = Math.abs(px - x), v = Math.abs(py - y), d = pz - z + (px - x) ** 2 * 2.5;
      const frame = Math.max(u - w, v - h, -Math.max(u - w + 0.013, v - h + 0.012));
      const tongue = Math.max(Math.abs(py - y) - 0.005, Math.abs(px - x + w * 0.35) - w * 0.75);
      return Math.hypot(Math.max(Math.min(frame, tongue) + 0.003, 0), Math.max(Math.abs(d) - 0.006, 0)) - 0.004;
    };
    add(name, "steel", F, [x - w - 0.02, y - h - 0.02, z - 0.04, x + w + 0.02, y + h + 0.02, z + 0.03], { cell: 0.0042, share: 0.01, region: () => -0.008, buckle: true });
  }
}
