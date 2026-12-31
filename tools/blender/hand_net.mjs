// The two ends of hand_net.py: `write FOLDER` puts the hand's distance on a grid for Blender, `read FOLDER` turns the nets
// Blender made into site/smooth/sculpt/hand-net.json. A palm point is told by the hand's length and width, a finger point also by its place along and round that finger.
import fs from "node:fs";
import { PEOPLE } from "../../site/smooth/sculpt/body-people.js";
import { measure } from "../../site/smooth/sculpt/body-measure.js";
import { handParts, handDistance } from "../../site/smooth/sculpt/hand-form.js";
import { placeOn } from "../../site/smooth/sculpt/wear-form.js";
import { smin } from "../../site/smooth/sculpt/body-loft.js";

const [, , way, folder] = process.argv, m = measure(PEOPLE[5].body), P = handParts(m), { long: L, wide: W } = m.hand, r = (v) => Math.round(v * 1e3) / 1e3;
if (way === "write" && folder) {
  const own = handDistance(P), step = 0.0011, lo = [-0.24 * L, -1.45 * W, -0.055], hi = [1.06 * L, 2 * W, 0.045], n = lo.map((v, i) => Math.ceil((hi[i] - v) / step)), D = new Float32Array(n[0] * n[1] * n[2]);
  let i = 0;
  for (let x = 0; x < n[0]; x += 1) for (let y = 0; y < n[1]; y += 1) for (let z = 0; z < n[2]; z += 1) { const p = P.at(lo[0] + x * step, lo[1] + y * step, lo[2] + z * step); D[i++] = smin(P.wrist.distance(...p), own(...p), 0.005); }
  fs.writeFileSync(`${folder}/hand.bin`, Buffer.from(D.buffer));
  fs.writeFileSync(`${folder}/hand.json`, JSON.stringify({ lo, n, step, long: L }));
} else if (way === "read" && folder) {
  const chains = [...P.fingers, P.thumb], out = {};
  for (const [name, faces] of [["light", 480], ["full", 1100]]) {
    const N = JSON.parse(fs.readFileSync(`${folder}/net${faces}.json`, "utf8"));
    out[name] = { faces: N.faces, uv: N.uv.map((f) => f.map((p) => p.map((v) => Math.round(v * 4095)))), points: N.points.map((q) => {
      const p = P.at(...q); let best = null;
      chains.forEach((c, k) => { const f = placeOn(c, ...p), R = c.radii(Math.max(0, Math.min(2, f.t))), far = Math.sqrt(f.far) / R[1] + (f.t < -0.05 ? 9 : 0); if (!best || far < best.far) best = { far, k, f }; });
      const here = [r(q[0] / L), r(q[1] / W), r(q[2] / W)]; if (best.far > 1.9) return here;
      const { f, k } = best, o = [0, 1, 2].map((i) => p[i] - f.g.a[i]), on = (a) => o[0] * a[0] + o[1] * a[1] + o[2] * a[2], R = chains[k].radii(f.t), b = on(f.g.f);
      return [...here, k, r(f.t), r(b / (b > 0 ? R[1] : R[2])), r(on(f.g.s) / R[0])];
    }) };
  }
  fs.writeFileSync(new URL("../../site/smooth/sculpt/hand-net.json", import.meta.url), JSON.stringify(out));
} else console.log("node tools/blender/hand_net.mjs write|read FOLDER");
