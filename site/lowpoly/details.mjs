// The two big things that follow from a recipe: an empty scabbard for a sword in the hand, and a quiver
// (extras: ["quiver"]). Kept few and large: low poly reads by its big shapes.
import { add, lerp } from "./shapes.mjs";

/** An empty scabbard for a sword in the hand, or a quiver of arrows on the back. */
export function gearDetail(mesh, m, r) {
  for (const g of r.gear || []) if (g.type === "sword" && g.at === "hand") {
    const k = -(g.side ?? -1), a = [k * 6.9 * m.broad, 37.6, 1.2], b = [k * 11.4 * m.broad, 17.5, -5.4];
    mesh.bar(a, b, 2.2, 1.1, "#3a2620", "hips", { w2: 1.3, t2: 0.7 });
    for (const t of [0.06, 0.42]) mesh.bar(lerp(a, b, t), lerp(a, b, t + 0.07), 2.5, 1.4, "#c89c3e", "hips");
    mesh.gem(b, 0.85, 0.8, "#c89c3e", "hips", { n: 4, low: 1.6 });
  }
  if (r.extras?.includes("quiver")) {
    const a = [3.6, 33.5, -7.0], b = [-3.4, 50.5, -6.4];
    mesh.bar(a, b, 3.4, 3.4, "#6a4028", "chest", { w2: 4.0, t2: 4.0, sides: 7 });
    for (const t of [0.12, 0.86]) mesh.bar(lerp(a, b, t), lerp(a, b, t + 0.08), 4.3, 4.3, "#3e2618", "chest", { sides: 7 });
    for (const [dx, dz, up] of [[-0.9, 0.5, 6.4], [0.6, -0.6, 7.4], [-0.2, -0.2, 5.4], [1.0, 0.7, 6.0]]) {
      const from = add(b, [dx, -0.5, dz]), to = add(b, [dx - up * 0.38, up, dz]);
      mesh.bar(from, to, 0.34, 0.34, "#caa878", "chest");
      for (const [x, z] of [[0.95, 0], [-0.95, 0], [0, 0.95]]) mesh.sheet([[lerp(from, to, 0.62), add(lerp(from, to, 0.66), [x, 0, z])], [to, add(to, [x * 0.6, -0.4, z * 0.6])]], "#b4432f", "chest");
    }
  }
}
