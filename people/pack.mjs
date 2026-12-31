// Packs the kit into one small binary: a GLB shell whose `extras.kit` says where each list lies.
// The page and the tests read it with site/person-kit.js.
export const BONES = ["hips", "spine", "chest", "neck", "head", ...["l", "r"].flatMap((s) => ["upperarm", "forearm", "hand", "index", "index2", "middle", "middle2", "ring", "ring2", "little", "little2", "thumb", "thumb2", "thigh", "shin", "foot", "toe"].map((b) => `${b}_${s}`)), "tail1", "tail2"];
const PARENT = { spine: "hips", chest: "spine", neck: "chest", head: "neck", upperarm: "chest", forearm: "upperarm", hand: "forearm", index: "hand", middle: "hand", ring: "hand", little: "hand", thumb: "hand", index2: "index", middle2: "middle", ring2: "ring", little2: "little", thumb2: "thumb", thigh: "hips", shin: "thigh", foot: "shin", toe: "foot", tail1: "head", tail2: "tail1" };

const { round, max, min, abs, floor } = Math;

/** The four strongest bones of a corner as [indices, bytes that add up to 255]. */
function weigh(w) {
  const list = Object.entries(w).map(([b, k]) => [BONES.indexOf(b), k]).filter(([b, k]) => b >= 0 && k > 0.002).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = list.reduce((s, [, k]) => s + k, 0);
  const bytes = list.map(([, k]) => round((k / sum) * 255));
  bytes[0] += 255 - bytes.reduce((s, v) => s + v, 0);
  while (list.length < 4) { list.push([0, 0]); bytes.push(0); }
  return [list.map(([b]) => b), bytes];
}

export function packKit(kit) {
  const { base } = kit, parts = [], views = [];
  let long = 0;
  const put = (arr) => {
    const bytes = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength), pad = (4 - (bytes.length % 4)) % 4;
    views.push({ buffer: 0, byteOffset: long, byteLength: bytes.length });
    parts.push(bytes, new Uint8Array(pad)); long += bytes.length + pad;
    return [views.length - 1, arr.constructor.name];
  };
  // Only corners that move are kept, each as three short numbers and one shared step.
  const moves = (d) => {
    const ids = [];
    let most = 1e-9;
    for (let i = 0; i < d.length / 3; i += 1) { const m = max(abs(d[i * 3]), abs(d[i * 3 + 1]), abs(d[i * 3 + 2])); most = max(most, m); if (m > 2e-5) ids.push(i); }
    const step = most / 32000;
    return { step, ids: put(Uint16Array.from(ids)), d: put(Int16Array.from(ids.flatMap((i) => [0, 1, 2].map((k) => round(d[i * 3 + k] / step))))) };
  };
  const points = Float32Array.from(kit.points), P = Float32Array.from(base.positions), all = base.verts.map((v) => weigh(v.w));
  const t1 = kit.points.slice(BONES.indexOf("tail1") * 3), t2 = kit.points.slice(BONES.indexOf("tail2") * 3);
  // Hair behind the head swings: the lower it hangs from the knot, the more.
  const tail = ([x, y, z]) => {
    if (z > t1[2] + 0.004 || abs(x) > 0.09) return null;
    const on = min(1, (t1[2] + 0.004 - z) / 0.02) * min(1, max(0, (t1[1] + 0.03 - y) / 0.05)), far = min(1, max(0, (t2[1] + 0.03 - y) / 0.08));
    return weigh({ head: 1 - on + 1e-6, tail1: on * (1 - far), tail2: on * far });
  };
  const piece = (p) => {
    const out = { name: p.name, mat: p.mat, count: p.ids ? p.ids.length : p.at.length / 3, uv: put(Float32Array.from(p.uv)), tris: put(Uint16Array.from(p.tris)) };
    if (p.both) out.both = true;
    if (p.earFrom !== undefined) out.earFrom = p.earFrom;
    if (p.cut !== undefined) out.cut = p.cut;
    if (p.ids) Object.assign(out, { ids: put(Uint16Array.from(p.ids)), off: put(Float32Array.from(p.off)) });
    else {
      const { ids, w, many } = p.bind, joints = [], weights = [], grown = p.mat.startsWith("hair") || p.mat === "brow" || p.mat === "lash";
      Object.assign(out, { at: put(Float32Array.from(p.at)), near: put(Uint16Array.from(ids)), nearW: put(Float32Array.from(w)), many });
      if (p.normals) out.normals = put(Float32Array.from(p.normals));
      for (let i = 0; i < out.count; i += 1) {
        const sum = {};
        for (let k = 0; k < many; k += 1) for (const [b, v] of Object.entries(base.verts[ids[i * many + k]].w)) sum[b] = (sum[b] || 0) + v * w[i * many + k];
        const [j, q] = (p.name.startsWith("tail") && grown && tail(p.at.slice(i * 3, i * 3 + 3))) || weigh(grown ? { head: 1 } : sum);
        joints.push(...j); weights.push(...q);
      }
      Object.assign(out, { joints: put(Uint8Array.from(joints)), weights: put(Uint8Array.from(weights)) });
    }
    if (p.rows) out.rows = put(Uint8Array.from(p.rows.map((r) => min(99, floor(r)))));
    return out;
  };
  const json = {
    asset: { version: "2.0", generator: "Comet Kit People" }, buffers: [{ byteLength: 0 }], bufferViews: views,
    extras: { kit: {
      version: 1, bones: BONES,
      parents: BONES.map((b) => { const [n, s] = b.split("_"), p = PARENT[n]; return p ? BONES.indexOf(BONES.includes(p) ? p : `${p}_${s}`) : -1; }),
      net: put(P), quads: put(Uint16Array.from(base.faces.flatMap((f) => f.v))), points: put(points),
      joints: put(Uint8Array.from(all.flatMap(([j]) => j))), weights: put(Uint8Array.from(all.flatMap(([, w]) => w))),
      sliders: Object.fromEntries(Object.entries(kit.sliders).map(([id, s]) => [id, { net: moves(s.net), points: put(Float32Array.from(s.points)) }])),
      moods: Object.fromEntries(Object.entries(kit.moods).map(([id, s]) => [id, { net: moves(s.net) }])),
      head: piece(kit.head), arms: piece(kit.arms), brow: piece(kit.hair.brow), lash: piece(kit.hair.lash),
      hair: Object.fromEntries(Object.entries(kit.hair.styles).map(([n, list]) => [n, list.map(piece)])),
      outfits: Object.fromEntries(kit.outfits.map((o) => [o.name, { skinFrom: o.skinFrom, pieces: o.pieces.map(piece) }])),
    } },
  };
  json.buffers[0].byteLength = long;
  const text = Buffer.from(JSON.stringify(json)), room = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 32)]), head = Buffer.alloc(20), mid = Buffer.alloc(8);
  [0x46546c67, 2, 28 + room.length + long, room.length, 0x4e4f534a].forEach((v, i) => head.writeUInt32LE(v, i * 4));
  mid.writeUInt32LE(long, 0); mid.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([head, room, mid, ...parts]);
}
