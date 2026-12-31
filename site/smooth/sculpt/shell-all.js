// Everything worn on top of the body: which pieces a person needs, made and baked.
import { shell, pair } from "./shell.js";
import { finisher } from "./wear-paint.js";
import { pen } from "./wear-lines.js";
import { skirtOf } from "./shell-skirt.js";
import { hatOf } from "./shell-hats.js";
import { capeOf } from "./shell-cape.js";
import { armourOf } from "./shell-armour.js";

const { sin, max, PI } = Math;

/** The boot's shaft with its rolled top, for legs whose trousers do not cover it. */
function shafts(person, look, finish, { size, fine, light }) {
  const { measure: m, field: F } = person, { s, w } = m, leg = F.parts.leg, own = look.boots || [118, 88, 62], high = 1.68, r = w.leg * 0.47 + 0.0135 * s;
  const at = (u, v) => { const t = high + (1.99 - high) * v, th = u * 2 * PI, { g, centre } = leg.at(t), roll = 0.0045 * s * max(0, 1 - v / 0.12) + 0.0016 * s * sin(v * 26 + 2 * sin(th)) * sin(v * PI), k = r + roll; return [0, 1, 2].map((q) => centre[q] + g.s[q] * sin(th) * k + g.f[q] * Math.cos(th) * k * 1.06); };
  const one = shell({ name: "shafts", at, around: fine ? 32 : 22, rows: fine ? 12 : 8, light, thick: 0.004 * s, size: size && size / 2, bones: () => [["shin_l", 1]], paint: (p, u, v) => { const pn = pen(s); pn.seam((v - 0.13) * 0.12 * s, 0.8); pn.stitch((v - 0.18) * 0.12 * s, u * 0.3); pn.seam((Math.abs(u - 0.5) - 0.25) * 0.3 * s, 0.8); return finish(...p, own, "boot", pn.done()); } });
  return [pair(one)];
}

/** The meshes on top of the dressed body. Nothing for the first people's jacket and trousers. */
export function piecesOf(person, look = {}, { size = 512, fine = false, light = false } = {}) {
  const { cut } = person.measure, out = [], finish = finisher(person.measure.s, look), how = { size, fine, light };
  if (!cut) return out;
  if (cut.tail) out.push(skirtOf(person, look, finish, how));
  if (cut.leg?.plain || cut.leg?.end) out.push(...shafts(person, look, finish, how));
  if (cut.torso?.plates) out.push(...armourOf(person, look, finish, how));
  if (cut.back !== "none") out.push(...capeOf(person, look, finish, how));
  if (cut.hat !== "none") out.push(...hatOf(person, look, finish, how));
  return out;
}
