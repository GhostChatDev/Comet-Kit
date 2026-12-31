// Everything worn on top of the body: which pieces a person needs, made and baked.
import { shell, pair } from "./shell.js";
import { finisher } from "./wear-paint.js";
import { SHOES, shoeOf } from "./shoe-form.js";
import { pen } from "./wear-lines.js";
import { skirtOf } from "./shell-skirt.js";
import { hatOf } from "./shell-hats.js";
import { capeOf } from "./shell-cape.js";
import { armourOf } from "./shell-armour.js";

const { sin, max, min, PI } = Math;

/** What stands between shoe and hem: the boot's shaft with its rolled top, a long sock, or a riding boot up to the knee over the trousers. */
function shafts(person, look, finish, kind, { size, fine, light }) {
  const { measure: m, field: F } = person, { s, w } = m, leg = F.parts.leg, tall = kind === "tall", low = SHOES[kind].high < 0.15, plate = kind === "plated", own = low ? look.socks || [142, 136, 124] : plate ? look.metal || [134, 134, 138] : look.boots || [118, 88, 62], high = tall ? 1.2 : 1.68;
  const thin = w.leg * 0.4 + 0.0145 * s, wide = tall ? w.leg * 0.8 + 0.004 : w.leg * 0.47 + 0.0135 * s;
  const at = (u, v) => {
    const t = high + (1.99 - high) * v, th = u * 2 * PI, { g, centre } = leg.at(t), fall = min(1, max(0, (v - 0.2) / 0.75)), roll = (low ? 0.0016 : 0.0045) * s * max(0, 1 - v / 0.12) + (tall ? 0.0032 : 0.0016) * s * sin(v * 26 + 2 * sin(th)) * sin(v * PI) * (tall ? 0.25 + v : 1);
    const k = wide + (thin - wide) * fall * fall * (3 - 2 * fall) + roll; return [0, 1, 2].map((q) => centre[q] + g.s[q] * sin(th) * k + g.f[q] * Math.cos(th) * k * 1.06);
  };
  const paint = (p, u, v) => {
    const pn = pen(s), rib = 0.5 + 0.5 * sin(u * 46 * 2 * PI);
    if (low) { pn.raise(0.0007 * s * rib); pn.shade(0.86 + 0.14 * rib); return finish(...p, own, "wool", pn.done()); }
    pn.seam((v - 0.13) * 0.12 * s, 0.8); pn.stitch((v - 0.18) * 0.12 * s, u * 0.3); pn.seam((Math.abs(u - 0.5) - 0.25) * 0.3 * s, 0.8); return finish(...p, own, plate ? "metal" : "boot", pn.done());
  };
  return [pair(shell({ name: "shafts", at, around: fine ? 32 : 22, rows: fine ? 14 : tall ? 11 : 8, light, thick: 0.004 * s, size: size && size / 2, metal: plate, bones: () => [["shin_l", 1]], paint }))];
}

/** The meshes on top of the dressed body. Nothing for the first people's jacket and trousers. */
export function piecesOf(person, look = {}, { size = 512, fine = false, light = false } = {}) {
  const { cut } = person.measure, out = [], finish = finisher(person.measure.s, look), how = { size, fine, light }, kind = shoeOf(look);
  if (!cut) return out;
  if (cut.tail) out.push(skirtOf(person, look, finish, how));
  if (kind === "tall" || cut.leg?.plain || cut.leg?.end) out.push(...shafts(person, look, finish, kind, how));
  if (cut.torso?.plates) out.push(...armourOf(person, look, finish, how));
  if (cut.back !== "none") out.push(...capeOf(person, look, finish, how));
  if (cut.hat !== "none") out.push(...hatOf(person, look, finish, how));
  return out;
}
