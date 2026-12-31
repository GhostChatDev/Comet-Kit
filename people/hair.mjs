// Three heads of hair, brows and lashes, as loose pieces that follow the skin under them.
// The pictures are grey: any hair colour is one tint over them.
import { frame } from "./form/hair-flow.js";
import { builder } from "./form/hair-cards.js";
import { strands } from "./form/hair-picture.js";
import { tail } from "./form/hair-long.js";
import { bob } from "./form/hair-bob.js";
import { crop } from "./form/hair-short.js";
import { brows, lashes } from "./form/hair-brows.js";
import { bindTo, layOn } from "./wear-pieces.mjs";

const GREY = [[92, 90, 88], [158, 154, 150], [236, 230, 224]];
export const HAIR_COLOURS = { black: [44, 36, 34], brown: [116, 74, 48], copper: [190, 92, 44], blond: [226, 184, 122], silver: [214, 212, 212] };

function loose(net, name, mat, made, allow) {
  const list = made.filter((m) => m.indices.length), at = [], uv = [], normals = [], tris = [];
  for (const m of list) {
    const from = at.length / 3;
    for (const v of m.positions) at.push(v);
    for (const v of m.normals) normals.push(v);
    // Clear of the picture's rim: it repeats, and the far side would show as a line.
    m.uv.forEach((v, i) => uv.push(mat === "hairCrop" && i % 2 === 0 ? 0.004 + v * 0.988 : v));
    for (const i of m.indices) tris.push(i + from);
  }
  return { name, mat, at, uv, tris, normals, bind: bindTo(net, at, allow), both: true };
}

export function hairPieces(net, head, { size = 512 } = {}) {
  const F = frame(net.field), onHead = (i) => net.limb[i] === "head" && net.positions[i * 3 + 1] > net.measure.y.chin;
  const { centre: c, H } = net.field, face = (i) => onHead(i) && net.positions[i * 3 + 2] > c[2] + 0.12 * H && net.positions[i * 3 + 1] > c[1] - 0.09 * H && net.positions[i * 3 + 1] < c[1] + 0.24 * H;
  const solid = strands(GREY, { size, wide: size / 2, times: 5 }), cards = strands(GREY, { size, locks: 4, seed: 19 });
  const make = () => builder(F, { kind: "hair", round: 0.82 });
  const out = { styles: {}, pictures: { hairCap: solid, hairLocks: cards } };
  for (const [name, style, detail] of [["tail", tail, 0.34], ["bob", bob, 0.2]]) {
    const cap = make(), locks = make(), tie = make();
    style(F, { cap, locks, tie }, { part: 1, detail });
    out.styles[name] = [loose(net, `${name}Cap`, "hairCap", [cap.done(), ...(name === "tail" ? [tie.done()] : [])], onHead), loose(net, `${name}Locks`, "hairLocks", [locks.done()], onHead)];
  }
  // The cap lies clear of the coarse net under it, so no bare skin shows through.
  for (const [name, [cap]] of Object.entries(out.styles)) layOn(net, cap, [head], name === "tail" ? 0.006 : 0.004, 0.03);
  const shells = crop(F, { layer: () => builder(F, { kind: "hair", round: 0.82 }) }, { style: "crop", colours: GREY, detail: 0.3 });
  out.pictures.hairCrop = shells[0];
  out.styles.crop = shells.map((s, k) => ({ ...loose(net, `crop${k}`, "hairCrop", [s], onHead), cut: s.alphaTest }));
  const brow = builder(F, { kind: "brow" }), pic = brows(F, { brow }, { colour: [150, 146, 142], detail: 0.4 });
  out.pictures.brow = pic;
  out.brow = loose(net, "brows", "brow", [brow.done()], face);
  const lash = builder(F, { kind: "lash", round: 0 });
  lashes(F, { lash }, { detail: 0.4 });
  out.lash = loose(net, "lashes", "lash", [lash.done()], face);
  return out;
}
