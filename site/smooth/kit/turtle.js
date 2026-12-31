// A turtle: a domed shell of plates on a low body, four stumps under it, and a long neck that
// holds the head up in front.
import { frame } from "./builder.js";
import { face, arms, foot } from "./limbs.js";
import { deep, mix } from "./palette.js";

export function turtle(b, w, { P, headK, chub, held }) {
  const c = b.recipe.colours;
  c.shell = w.colours.shell ?? w.colours.second ?? "#a5692f";
  c["shell seam"] = deep(c.shell, 0.4);
  c["shell light"] = mix(c.shell, "#ffe3a0", 0.4);
  b.bone("hips", undefined, P(0, 0.45, -0.3));
  b.bone("chest", "hips", P(0, 0.5, 0.15));
  b.bone("head", "chest", P(0, 0.95, 0.5));
  b.bone("leg", "hips", P(0.36, 0.4, -0.42), true);
  b.bone("foot", "leg", P(0.42, 0.08, -0.42), true);
  b.ball("belly", P(0, 0.46, -0.12), [0.4 * chub, 0.24, 0.52], "skin", { bone: "hips" });
  b.limb("neck", P(0, 0.48, 0.36), P(0, 0.98, 0.62), [0.2 * chub, 0.17], "skin", { bone: "chest", blend: 0.14 });
  const at = P(0, 1.14, 0.66), f = frame(at, headK * 1.14, [0, 1.14, 0.62]);
  b.ball("head", f(0, 1.14, 0.62), f.len([0.36, 0.32, 0.33]), "skin", { bone: "head", blend: 0.1 });
  b.limb("leg", P(0.3, 0.42, -0.42), P(0.42, 0.17, -0.42), [0.17, 0.15], "skin", { bone: "leg", blend: 0.07, mirror: true });
  foot(b, [0.43 * chub, -0.4], [0.16, 0.105, 0.17], "skin", { toes: 3, long: 0.85 });
  b.cone("tail", P(0, 0.44, -0.55), P(0, 0.34, -0.9), 0.1, "skin", { bone: "hips", blend: 0.05 });
  // The front legs: the foot stays on the floor, unless that side holds something.
  const rest = [0.45 * chub, 0.175, 0.34];
  const hands = arms(b, held, { shoulder: P(0.3, 0.5, 0.18), rest, grip: P(0.68, 0.62, 0.45), r: [0.14, 0.115], hand: 0.115, fingers: 3, blend: 0.07 });
  // The shell: a dome, cut flat below, with a thick lip round it.
  b.mesh("dome", { look: "shiny", fine: 1.2 });
  const mid = P(0, 0.62, -0.22), o = { mesh: "dome", bone: "chest" };
  b.ball("shell", mid, [0.57 * chub, 0.47, 0.63], "shell", o);
  b.part("under shell", "box", { at: [0, mid[1] - 0.6, mid[2]], size: [1, 0.48, 1], round: 0.02 }, undefined, { ...o, cut: true, blend: 0.05 });
  const lip = [...Array(12).keys()].map((i) => {
    const a = (i / 12) * 2 * Math.PI;
    return [Math.sin(a) * 0.54 * chub, mid[1] - 0.1, mid[2] + Math.cos(a) * 0.6];
  });
  b.mesh("lip", { swept: true });
  b.curve("lip", lip, lip.map(() => 0.065), "shell light", { mesh: "lip", loop: true, bone: "chest" });
  // Plates: seams that run round the top one and down to the lip.
  const on = (a, up) => b.out(mid, [Math.sin(a) * Math.cos(up), Math.sin(up), Math.cos(a) * Math.cos(up)], "dome");
  const seam = (points) => b.stroke("shell seam", points, points.map(() => 0.018), { mesh: "dome", soft: 0.006, dent: 0.02 });
  const turn = [...Array(6).keys()].map((i) => (i / 6) * 2 * Math.PI);
  b.dot("shell light", on(0, 1.55), 0.2, { mesh: "dome", soft: 0.012 });
  for (const a of turn) b.dot("shell light", on(a + Math.PI / 6, 0.5), 0.12, { mesh: "dome", soft: 0.012 });
  seam([...turn, 0].map((a) => on(a, 0.98)));
  for (const a of turn) seam([on(a, 0.98), on(a, 0.62), on(a, 0.3), on(a, 0.02)]);
  b.dot("belly", f(0, 1.01, 0.86), f.len([0.2, 0.13, 0.18]), { soft: 0.02 });
  const [ex, ey] = f(0.14, 1.2, 0);
  const eye = face(b, w, { x: ex, y: ey, r: 0.095 * f.k, yaw: 16, mouthY: f(0, 1.02, 0)[1], wide: 0.09 * f.k, high: 0.065 * f.k, plain: "smile" });
  // Spikes asked for stand in rows over the shell, where they are seen from the front too.
  const spikes = [[0, 0.02, 1], [0, -0.42, 0.9], [0, -0.85, 0.8], [0.62, -0.05, 0.85], [-0.62, -0.05, 0.85], [0.62, -0.62, 0.8], [-0.62, -0.62, 0.8]]
    .map(([x, z, size]) => ({ middle: mid, dir: [x, 0.8, z], size: 1.25 * size, bone: "chest", mesh: "dome", lean: [0, 0.3, -0.35] }));
  return {
    spikes, eye, f: frame(at, f.k, [0, 1.6, 0]), head: { at, rx: 0.36 * f.k, ry: 0.32 * f.k, r: 0.34 * f.k }, torso: { at: mid, r: 0.5 * chub }, cover: "dome",
    neck: { y: P(0, 0.86, 0)[1], z: P(0, 0.86, 0.47)[2], axis: [0, 0.85, 0.5] }, wingRoot: [0.18, mid[1] + 0.32, -0.3], wingY: mid[1], capeLow: 0.2, packY: 0.8,
    hands, lean: 0.35, poleTop: 1.45, k: 0.8, hornK: 0.6 * f.k, between: 0.26,
  };
}
