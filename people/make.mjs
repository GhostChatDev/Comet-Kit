// Makes everything the People page needs, from the formulas:
//   node people/make.mjs && python3 people/pictures.py
// writes site/assets/people/kit.glb (net, sliders, moods, pieces) and the baked pictures.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { personNet, numbers, MAKES } from "./form/person-net.js";
import { eyePicture } from "./form/eye-look.js";
import { baseNet } from "./net.mjs";
import { ranger, courier } from "./wear-outfits.mjs";
import { headPiece, armPiece, bakeSkins } from "./skin.mjs";
import { hairPieces } from "./hair.mjs";
import { LOOKS, clothPaint, trimPaint } from "./cloth.mjs";
import { bakeCloth, bakeTrim } from "./cloth-bake.mjs";
import { packKit } from "./pack.mjs";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
export const BONES = ["hips", "spine", "chest", "neck", "head", ...["l", "r"].flatMap((s) => ["upperarm", "forearm", "hand", "index", "middle", "ring", "little", "thumb", "thigh", "shin", "foot", "toe"].map((b) => `${b}_${s}`)), "tail1", "tail2"];
export const PARENT = { spine: "hips", chest: "spine", neck: "chest", head: "neck", upperarm: "chest", forearm: "upperarm", hand: "forearm", index: "hand", middle: "hand", ring: "hand", little: "hand", thumb: "hand", thigh: "hips", shin: "thigh", foot: "shin", toe: "foot", tail1: "head", tail2: "tail1" };

/** Faces beyond form: a brow drawn up or down by hand. [inner, outer, pinch] in head units. */
const MOODS = {
  glad: [{ smile: 1.05, eyeOpen: -0.35, mouthW: 0.4, corner: 0.4 }, [0.004, 0.008, 0]],
  angry: [{ corner: -1.1, eyeOpen: -0.75, lipUp: -0.7, noseW: 0.3 }, [-0.034, 0.012, -0.012]],
  afraid: [{ corner: -0.9, eyeOpen: 1.7, eyeH: 0.5, mouthW: -0.5 }, [0.042, 0.004, -0.008]],
  tired: [{ corner: -0.8, shut: 0.48, smile: -0.2 }, [0.004, -0.016, 0]],
  blink: [{ shut: 1 }, [-0.002, -0.004, 0]],
};

/** Where the bones and eyes are: a flat list, so that sliders can move it like corners. */
function pointsOf(net) {
  const { joints: j, y, foot, H } = net.measure, { marks: { eye }, centre: c, parts: P } = net.field, at = {};
  at.hips = [0, y.hip + 0.02, 0]; at.spine = [0, y.waist, -0.004]; at.chest = [0, y.rib + 0.03, -0.012]; at.neck = [0, y.neck - 0.012, -0.022]; at.head = [0, y.chin + 0.1 * H, -0.012];
  const left = { upperarm: j.shoulder, forearm: j.elbow, hand: j.wrist, thumb: P.hand.thumb.joints[0], thigh: j.hip, shin: j.knee, foot: j.ankle, toe: [j.ankle[0] + 0.004, foot.wide * 0.42, j.ankle[2] + foot.long * 0.52] };
  ["index", "middle", "ring", "little"].forEach((n, k) => { left[n] = P.hand.fingers[k].joints[0]; });
  for (const [n, p] of Object.entries(left)) { at[`${n}_l`] = p; at[`${n}_r`] = [-p[0], p[1], p[2]]; }
  at.tail1 = [0, c[1] + 0.2 * H, c[2] - 0.55 * H]; at.tail2 = [0.02 * H, c[1] - 0.12 * H, c[2] - 0.66 * H];
  // Last: the left eye's middle, and its size.
  return [...BONES.flatMap((b) => at[b]), c[0] + eye.x * H, c[1] + eye.y * H, c[2] + eye.z * H, eye.r * H, 0, 0];
}

function drawBrow(net, base, [inner, outer, pinch]) {
  const { centre: c, H } = base.field, out = Float64Array.from(net.positions);
  base.limb.forEach((limb, i) => {
    if (limb !== "head") return;
    const x = (base.positions[i * 3] - c[0]) / H, y = (base.positions[i * 3 + 1] - c[1]) / H, z = (base.positions[i * 3 + 2] - c[2]) / H;
    if (z < 0.12 || y < 0.03) return;
    const on = Math.exp(-(((y - 0.105) / 0.055) ** 2)) * Math.min(1, (z - 0.12) / 0.08) * Math.min(1, (y - 0.03) / 0.03), a = Math.exp(-(((Math.abs(x) - 0.05) / 0.055) ** 2)), b = Math.exp(-(((Math.abs(x) - 0.215) / 0.07) ** 2));
    out[i * 3 + 1] += H * on * (inner * a + outer * b);
    out[i * 3] += H * on * pinch * a * Math.tanh(x * 30);
  });
  return out;
}

export function makeKit() {
  const base = baseNet(), points = pointsOf(base), sliders = {}, moods = {};
  for (const id of Object.keys(MAKES)) {
    const [a, b] = [-1, 1].map((v) => personNet(numbers({ [id]: v }), { like: base })), pa = pointsOf(a), pb = pointsOf(b);
    sliders[id] = { net: base.positions.map((_, i) => (b.positions[i] - a.positions[i]) / 2), points: points.map((_, i) => (pb[i] - pa[i]) / 2) };
  }
  for (const [id, [face, brow]] of Object.entries(MOODS)) {
    const got = drawBrow(personNet(numbers({}, face), { like: base }), base, brow);
    // A mood lives in the face: the back of the head and the neck stay still.
    moods[id] = { net: got.map((v, i) => { const k = Math.floor(i / 3), z = (base.positions[k * 3 + 2] - base.field.centre[2]) / base.field.H; return base.limb[k] === "head" ? (v - base.positions[i]) * Math.min(1, Math.max(0, (z - 0.02) / 0.12)) : 0; }) };
  }
  const outfits = [ranger, courier].map((make) => make(base)), head = headPiece(base), arms = armPiece(base), hair = hairPieces(base);
  return { base, points, sliders, moods, outfits, head, arms, hair };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const kit = makeKit(), { base, outfits, head, arms, hair } = kit, raw = path.join(root, "build", "people"), out = path.join(root, "site", "assets", "people");
  fs.rmSync(raw, { recursive: true, force: true }); fs.mkdirSync(raw, { recursive: true }); fs.mkdirSync(out, { recursive: true });
  const put = (name, { w, h, rgb, rgba }) => fs.writeFileSync(path.join(raw, `${name}.${w}x${h}x${rgba ? 4 : 3}.raw`), rgba || rgb);
  const set = (name, maps, only = ["colour", "normal", "orm"]) => only.forEach((k) => put(`${name}-${k}`, maps[k]));
  fs.writeFileSync(path.join(out, "kit.glb"), packKit(kit));
  Object.entries(bakeSkins(base, head, arms)).forEach(([name, got], i) => {
    for (const part of ["head", "arms"]) { put(`${part}-${name}-colour`, got[part].colour); if (!i) set(part, got[part], ["normal", "orm"]); }
  });
  for (const [name, iris] of Object.entries({ brown: [98, 62, 38], green: [72, 112, 74], blue: [74, 112, 150] })) put(`eye-${name}-colour`, eyePicture(base.field.marks, iris));
  for (const { name, pieces } of outfits) {
    const paint = clothPaint(base.measure, LOOKS[name]), loose = { top: 1, trousers: name === "ranger" ? 1 : 0.55, boots: 0 };
    for (const p of pieces.filter((q) => q.off)) set(`${name}-${p.mat}`, bakeCloth(base, p, paint[p.mat], loose[p.mat], p.mat === "top" ? 1024 : 512));
    set(`${name}-trim`, bakeTrim(trimPaint(LOOKS[name])));
  }
  for (const [name, pic] of Object.entries(hair.pictures)) { put(`${name}-colour`, pic.map); if (pic.normalMap) put(`${name}-normal`, pic.normalMap); }
  console.log(`net ${base.verts.length} corners, ${base.faces.length} faces; kit.glb ${fs.statSync(path.join(out, "kit.glb")).size} bytes`);
}
