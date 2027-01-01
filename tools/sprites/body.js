// One low-poly person as a single skinned mesh that carries, for every corner, what the pixel maker needs to know:
// which colour, how softly the form turns, how open it lies, how loosely the cloth hangs, and what lies on top.
import * as THREE from "/vendor/three/three.bundle.min.js";
import { build } from "/facet/hero.js";
import { planes } from "/facet/glow.js";
import { shade } from "/facet/brush.js";
import { prepare, handsOf, rig } from "./joints.js";

const FINGER = 252; // stands where the place number stands and tells the dot maker: a finger, keep its thin lines

const key = (p) => p.map((v) => Math.round(v * 2000)).join();
const box = (points) => [0, 1, 2].map((k) => [Math.min(...points.map((p) => p[k])), Math.max(...points.map((p) => p[k]))]);

/** What kind of cloth a drawn piece is, read from its shape and its bones. */
export function kindOf(piece, hips) {
  const names = new Set(piece.bones.flat().map(([b]) => b)), [x, y, z] = box(piece.points), wide = x[0] < -0.08 && x[1] > 0.08, high = y[1] - y[0];
  const back = piece.points.reduce((s, p) => s + p[2], 0) / piece.points.length;
  if (wide && names.has("hips") && names.has("chest") && high > 0.35 && back < -0.1 && z[1] < 0.06) return "cape";
  if (x[0] < -0.06 && x[1] > 0.06 && names.has("thigh_l") && names.has("thigh_r") && y[0] < hips - 0.05) return "skirt";
  if (wide && high < 0.18 && y[0] > hips - 0.06 && y[1] < hips + 0.25 && z[0] < -0.05 && z[1] > 0.05) return "belt";
  return "";
}

/** How far each piece is drawn above (+) or below (-) where it lies, so that nothing pokes through: legs under the skirt or coat,
 *  an apron or a band down the front above it, and what is sewn on that above all. */
export function layersOf(pieces, kinds, middle) {
  const boxes = pieces.map((p) => box(p.points)), front = boxes.filter((b, i) => kinds[i] === "skirt" && b[2][0] > middle), robe = kinds.includes("skirt"), hem = Math.min(...boxes.filter((b, i) => kinds[i] === "skirt").map((b) => b[1][0]));
  return pieces.map((p, i) => {
    if (front.includes(boxes[i])) return 1.6;
    if (kinds[i] || !robe) return 0;
    const names = p.bones.flat().map(([b]) => b), [x, y, z] = boxes[i].map(([a, b]) => (a + b) / 2), leg = names.some((b) => /^(thigh|shin|foot)/.test(b)), [wide, , deep] = boxes[i].map(([a, b]) => b - a);
    // What goes round one leg, ends below the cloth or moves with the shin alone belongs to the leg; the rest hangs on the cloth.
    if (leg && ((wide > 0.1 && deep > 0.1 && Math.abs(x) > 0.04 && Math.abs(x) - wide / 2 < 0.16) || boxes[i][1][1] < hem + 0.02 || !names.some((b) => /^(hips|thigh)/.test(b)))) return -2.8;
    if (!names.every((b) => /^(hips|spine|chest|thigh_.|shin_.)$/.test(b))) return 0;
    if (z > middle + 0.05 && front.some((f) => x > f[0][0] && x < f[0][1] && y > f[1][0] && y < f[1][1])) return 2.4;
    return leg ? 1.2 : 0;
  });
}

/** Where on the person each piece is, so that an apron and boots of one leather can get different colours later. */
export const PLACES = ["head", "body", "arms", "legs", "feet", "held", "cape", "skirt", "belt"];
export function placeOf(piece, kind, hand) {
  if (kind) return kind;
  if (hand) return "arms";
  const sum = {}; for (const own of piece.bones) for (const [b, s] of own) { const name = b.replace(/\d?_[lr]$/, ""); sum[name] = (sum[name] || 0) + s; }
  const names = Object.keys(sum), all = (re) => names.every((n) => re.test(n)), far = box(piece.points).some(([a, b]) => b - a > 0.34);
  if (all(/^(hand|index|middle|ring|little|thumb)$/) || (all(/^(forearm|hand)$/) && far)) return "held";
  const most = names.sort((a, b) => sum[b] - sum[a])[0];
  // A jacket has many points round the neck, and is no hat: the trunk counts as one.
  const on = (re) => names.reduce((n, b) => n + (re.test(b) ? sum[b] : 0), 0);
  if (/^(head|neck)$/.test(most)) return on(/^(hips|spine|chest)$/) > on(/^(head|neck)$/) ? "body" : "head";
  if (/arm|hand|shoulder|index|middle|ring|little|thumb/.test(most)) return "arms";
  if (all(/^(shin|foot|toe)/)) return "feet";
  // The seat of the trousers hangs on the hips and a little on the spine; it goes with the legs, or a white shirt ends in white pants.
  const share = on(/^hips$/) / on(/./), [, tall] = box(piece.points);
  if (all(/^(hips|spine)$/) && share > 0.6 && share < 0.95 && tall[1] - tall[0] > 0.1) return "legs";
  return names.some((n) => n === "thigh") && !names.some((n) => /^(spine|chest)$/.test(n)) ? "legs" : /^(shin|foot|toe)/.test(most) ? "feet" : "body";
}

/** What the hand draws on it: 1 creases at the joints of cloth, 2 long folds, 3 tufts of fur, 4 strands of hair, 0 nothing. */
export function grainOf(kind, colour) {
  if (/fur|fleece/.test(colour)) return 3;
  if (/hair|beard/.test(colour)) return 4;
  if (/skin|lip|ear|eye|socket|steel|iron|gold|silver|bronze|metal|crystal|glass|wood|page|dark|lens|straw|stripe/.test(colour) || kind === "belt") return 0;
  return kind === "cape" || kind === "skirt" ? 2 : 1;
}

/** The painted normals: planes that meet softly share one direction, a sharp edge stays an edge. */
function rounded(list, creases, passes = 4) {
  let own = list.map((t) => [t.n, t.n, t.n]);
  const at = new Map();
  list.forEach((t, i) => t.p.forEach((p, c) => { const k = `${t.piece}|${key(p)}`; if (!at.has(k)) at.set(k, []); at.get(k).push([i, c]); }));
  const unit = (n) => { const l = Math.hypot(...n) || 1; return n.map((v) => v / l); };
  for (let turn = 0; turn < passes; turn += 1) {
    const flat = own.map((three) => unit([0, 1, 2].map((k) => three[0][k] + three[1][k] + three[2][k]))), next = own.map(() => [null, null, null]);
    for (const group of at.values()) for (const [i, c] of group) {
      const sum = [0, 0, 0];
      for (const [j] of group) if (list[i].n[0] * list[j].n[0] + list[i].n[1] * list[j].n[1] + list[i].n[2] * list[j].n[2] > creases[list[i].piece]) for (let k = 0; k < 3; k += 1) sum[k] += flat[j][k] * Math.sqrt(list[j].area);
      next[i][c] = unit(sum);
    }
    own = next;
  }
  return own;
}

/** { group, geometry, clips, colours, bones, head, hips, set, again, low }: set() bends the skin to the pose of the bones, again() puts back what set() gave. */
export function body(person) {
  const made = build(person), hips = person.frame.spine.hips, hands = handsOf(person, made.bones);
  const list = planes(person.pieces), kinds = person.pieces.map((p) => kindOf(p, hips)), boxes = person.pieces.map((p) => box(p.points));
  const places = person.pieces.map((p, i) => PLACES.indexOf(placeOf(p, kinds[i], hands.has(i))));
  // Skin and cloth are round, steel and wood keep their edges.
  const soft = rounded(list, person.pieces.map((p) => (/steel|iron|gold|silver|bronze|metal|crystal|glass|wood|page|blade|box|lens/.test(p.faces[0]?.c) ? 0.5 : 0.05))), colours = [], index = new Map();
  // The kit's own mesh is sorted by colour. Ours keeps the pieces apart, so its openness is worked out on our list.
  const flat = { positions: Float32Array.from(list.flatMap((t) => t.p.flat())), normals: Float32Array.from(list.flatMap((t) => [...t.n, ...t.n, ...t.n])) }, [open] = shade([flat]);
  const under = layersOf(person.pieces, kinds, made.bones.find((b) => b.name === "hips").at[2]);
  const corners = prepare(list.flatMap((t, i) => {
    const rgb = person.palette[t.colour] || [200, 0, 200], name = rgb.join();
    if (!index.has(name)) { index.set(name, colours.length); colours.push({ name: t.colour, rgb }); }
    const kind = kinds[t.piece], [, [low, top]] = boxes[t.piece], hand = hands.get(t.piece), grain = grainOf(kind, t.colour);
    return t.p.map((p, c) => {
      // Where two bones share the cloth it is bent: there it creases.
      const down = (top - p[1]) / (top - low || 1), bent = 1 - Math.max(...t.bones[c].map(([, s]) => s));
      return { p, n: soft[i][c], piece: t.piece, bones: t.bones[c].map((b) => [...b]),
        what: [index.get(name), kind === "belt" ? (p[2] < 0.03 ? 1.7 : 1) : under[t.piece] > 0 ? under[t.piece] * Math.min(1, Math.max(0, (hips + 0.03 - p[1]) / 0.08)) : under[t.piece], open[i * 3 + c], hand?.finger ? FINGER : places[t.piece]],
        hang: kind === "cape" ? [down, top] : kind === "skirt" ? [Math.max(0, hips - p[1]) * 0.55, hips] : [0, 0],
        grain: hand?.finger ? [5, hand.side(p)] : [grain, grain === 1 ? Math.min(1, 0.08 + bent * 2) : grain === 2 ? Math.min(1, 0.3 + down) : 1] };
    });
  }), made.bones, kinds);
  const geometry = new THREE.BufferGeometry(), put = (name, size, of) => { const a = new THREE.BufferAttribute(Float32Array.from(corners.flatMap(of)), size); geometry.setAttribute(name, a); return a; };
  const where = put("position", 3, (c) => c.p), faced = put("normal", 3, (c) => c.n); put("still", 3, (c) => c.p); put("what", 4, (c) => c.what); put("hang", 2, (c) => c.hang); put("grain", 2, (c) => c.grain);
  const bone = new Map(made.bones.map((b, i) => [b.name, i])), group = new THREE.Group(), bones = made.bones.map(({ name }) => Object.assign(new THREE.Bone(), { name }));
  made.bones.forEach((b, i) => { const p = bone.get(b.parent); bones[i].position.set(...b.at.map((v, k) => v - (p === undefined ? 0 : made.bones[p].at[k]))); (p === undefined ? group : bones[p]).add(bones[i]); });
  const mesh = new THREE.Mesh(geometry); mesh.frustumCulled = false; group.add(mesh);
  const skin = rig(corners, bones, group, made.bones, { hands, kinds, foot: person.frame.foot.long }, where.array, faced.array);
  const track = (t, times) => (t.path === "rotation" ? new THREE.QuaternionKeyframeTrack(`${t.bone}.quaternion`, times, t.values) : new THREE.VectorKeyframeTrack(`${t.bone}.position`, times, t.values));
  const clips = Object.fromEntries(made.moves.map((m) => [m.name, new THREE.AnimationClip(m.name, -1, m.tracks.map((t) => track(t, m.times)))]));
  return { group, mesh, clips, hands, piece: (i) => corners[i].piece, cape: (i) => kinds[corners[i].piece] === "cape", colours, bones: made.bones, head: bones[bone.get("head")], hips: bones[0], low: skin.low, again([a, b]) { where.array.set(a); faced.array.set(b); where.needsUpdate = true; faced.needsUpdate = true; },
    set() { skin.pose(); where.needsUpdate = true; faced.needsUpdate = true; return [where.array.slice(), faced.array.slice()]; } };
}
