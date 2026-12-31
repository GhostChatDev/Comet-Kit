// Wings of skin, of feathers or of a bee, rooted on the back that is given.
import { frame, rounded } from "./builder.js";

function skinWings(b, f) {
  b.mesh("membrane", { look: "soft", swept: true });
  b.mesh("wingbones", { swept: true });
  const points = f.all([[0.55, 1.43, -0.54], [1.32, 1.52, -0.796], [1.24, 1.02, -0.76], [0.9, 0.72, -0.641], [0.46, 0.8, -0.498], [0.17, 0.92, -0.404], [0.16, 1.08, -0.404]]);
  b.part("wing", "sheet", {
    points, thick: 0.03 * f.k, bow: 0, dents: [0.05, 0.2, 0.2, 0.18, 0.1, 0, 0], hub: f(0.66, 1.15, -0.571), through: true, sag: 0.022 * f.k,
    ribs: [[0, 1], [0, f(0.96, 1.3, -0.673), 2], [0, f(0.81, 1.12, -0.62), 3], [0, 4], [0, 6]],
  }, "wing", { mesh: "membrane", mirror: true, bone: "wing" });
  const rod = (id, line, r) => b.curve(id, f.all(line), f.len(r), "wing bone", { mesh: "wingbones", mirror: true, bone: "wing", flat: 1 });
  rod("wing arm", [[0.16, 1.08, -0.404], [0.3, 1.31, -0.455], [0.55, 1.43, -0.54], [0.93, 1.545, -0.668], [1.297, 1.517, -0.788]], [0.072, 0.058, 0.048, 0.034, 0.022]);
  rod("wing finger", [[0.55, 1.43, -0.54], [0.96, 1.3, -0.673], [1.226, 1.034, -0.756]], [0.044, 0.033, 0.022]);
  rod("wing finger", [[0.55, 1.43, -0.54], [0.81, 1.12, -0.62], [0.896, 0.74, -0.64]], [0.044, 0.033, 0.022]);
}

function featherWings(b, f) {
  b.mesh("feathers", { swept: true, shade: 0.4 });
  const rod = (id, line, r, flat, colour) => b.curve(id, f.all(line), f.len(r), colour, { mesh: "feathers", mirror: true, bone: "wing", flat });
  rod("wing arm", [[0.16, 1.08, -0.4], [0.36, 1.36, -0.5], [0.66, 1.5, -0.56], [0.98, 1.5, -0.6]], [0.09, 0.095, 0.075, 0.045], 0.7, "wing");
  [[1.0, 1.5, 1.45, 1.55], [0.92, 1.46, 1.36, 1.3], [0.79, 1.44, 1.16, 1.07], [0.63, 1.4, 0.91, 0.91], [0.47, 1.3, 0.62, 0.82], [0.32, 1.18, 0.37, 0.79]].forEach(([x, y, ex, ey], i) => {
    const z = -0.57 - i * 0.008;
    rod("feather", [[x, y, z], [x + (ex - x) * 0.42, y + (ey - y) * 0.36, z - 0.035], [x + (ex - x) * 0.78, y + (ey - y) * 0.74, z - 0.045], [ex, ey, z - 0.045]],
      [0.075, 0.12, 0.1, 0.022], 0.28, i % 2 ? "wing light" : "wing");
  });
}

function beeWings(b, f) {
  b.mesh("bee wings", { look: "shiny", swept: true, shade: 0 });
  const oval = (cx, cy, long, wide, slant) => [...Array(10).keys()].map((i) => {
    const a = (i / 10) * 2 * Math.PI, u = Math.cos(a) * long, v = Math.sin(a) * wide * (1 + 0.25 * Math.cos(a));
    const x = cx + u * Math.cos(slant) - v * Math.sin(slant), y = cy + u * Math.sin(slant) + v * Math.cos(slant);
    return f(x, y, -0.43 - 0.22 * Math.max(0, x - 0.12));
  });
  for (const [id, at] of [["wing", [0.64, 1.4, 0.56, 0.23, 0.55]], ["low wing", [0.51, 0.94, 0.4, 0.16, -0.3]]]) {
    b.part(id, "sheet", { points: rounded(oval(...at)), thick: 0.022 * f.k, inner: "bee light" }, "bee light", { mesh: "bee wings", mirror: true, bone: "wing" });
    const [cx, cy, long, , slant] = at;
    const from = [cx - Math.cos(slant) * long * 0.98, cy - Math.sin(slant) * long * 0.98];
    b.curve(`${id} vein`, [f(from[0], from[1], -0.43), f(cx, cy, -0.54), f(cx + Math.cos(slant) * long * 0.6, cy + Math.sin(slant) * long * 0.6, -0.6)],
      f.len([0.024, 0.018, 0.008]), "dark", { mesh: "bee wings", mirror: true, bone: "wing" });
  }
}

const KINDS = { skin: skinWings, feather: featherWings, bee: beeWings };

/** `root` is a point just inside the back, right of the middle; `k` the size of the wings. */
export function wings(b, kind, { root, k }) {
  b.bone("wing", "chest", root, true);
  (KINDS[kind] || skinWings)(b, frame(root, k, [0.16, 1.08, -0.404]));
}
