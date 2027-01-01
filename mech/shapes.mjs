// One resolved step of a machine part -> a Manifold solid, standing on z = 0 along +z.
// The caller turns it to its axis and moves it to "at". Every solid made here is the caller's.
import { lettering } from "./letters.mjs";

export const segments = (d) => Math.max(24, Math.min(192, Math.ceil(d * 4) * 2)); // finer for larger circles

function rounded(M, cross, r) {
  if (!r) return cross;
  const inner = cross.offset(-r, "Miter");
  const out = inner.offset(r, "Round", 2, segments(2 * r));
  inner.delete();
  cross.delete();
  return out;
}

function push(M, cross, h) {
  const solid = cross.extrude(h);
  cross.delete();
  return solid;
}

/** A box or cylinder with its top and bottom edges cut at 45 degrees: the hull of three slabs. */
function chamfered(M, cross, h, c) {
  const inner = cross.offset(-c, "Miter");
  const low = inner.extrude(0.001);
  const top = low.translate([0, 0, h - 0.001]);
  const mid = cross.extrude(h - 2 * c).translate([0, 0, c]);
  const hull = M.Manifold.hull([low, mid, top]);
  [inner, low, top, mid, cross].forEach((s) => s.delete());
  return hull;
}

/** The circles of a spur gear, half a tooth's angle at the pitch circle (with a little play), and the involute's own angle. */
export function gearSizes(teeth, module) {
  const pitch = (teeth * module) / 2, base = pitch * Math.cos((20 * Math.PI) / 180);
  const inv = (r) => { const t = Math.sqrt(Math.max((r / base) ** 2 - 1, 0)); return t - Math.atan(t); };
  return { pitch, tip: pitch + module, root: pitch - 1.25 * module, base, half: Math.PI / (2 * teeth) * 0.96, inv };
}

/** The outline of an involute-like spur gear with `teeth` teeth of the given module. */
export function gearOutline(teeth, module) {
  const { pitch, tip, root, base, half, inv } = gearSizes(teeth, module);
  const points = [];
  const at = (r, a) => points.push([r * Math.cos(a), r * Math.sin(a)]);
  for (let k = 0; k < teeth; k += 1) {
    const mid = (2 * Math.PI * k) / teeth;
    const angle = (r) => half + inv(pitch) - inv(Math.max(r, base));
    at(root, mid - angle(Math.max(root, base)));
    for (let i = 0; i <= 6; i += 1) { const r = Math.max(root, base) + (tip - Math.max(root, base)) * (i / 6); at(r, mid - angle(r)); }
    for (let i = 6; i >= 0; i -= 1) { const r = Math.max(root, base) + (tip - Math.max(root, base)) * (i / 6); at(r, mid + angle(r)); }
    at(root, mid + angle(Math.max(root, base)));
  }
  return points;
}

export function solidOf(M, p) {
  const { Manifold, CrossSection } = M;
  switch (p.shape) {
    case "box": {
      const [x, y, z] = p.size;
      const cross = rounded(M, CrossSection.square([x, y], true), Math.min(p.round ?? 0, Math.min(x, y) / 2 - 0.01));
      const c = Math.min(p.chamfer ?? 0, Math.min(x, y, z) / 2 - 0.01);
      return c > 0 ? chamfered(M, cross, z, c) : push(M, cross, z);
    }
    case "cylinder": {
      const c = Math.min(p.chamfer ?? 0, Math.min(p.d, p.h) / 2 - 0.01);
      const cross = CrossSection.circle(p.d / 2, segments(p.d));
      return c > 0 ? chamfered(M, cross, p.h, c) : push(M, cross, p.h);
    }
    case "cone": return Manifold.cylinder(p.h, p.d / 2, p.d2 / 2, segments(Math.max(p.d, p.d2)));
    case "sphere": return Manifold.sphere(p.d / 2, segments(p.d)).translate([0, 0, p.d / 2]);
    case "tube": return push(M, CrossSection.circle(p.d / 2, segments(p.d)).subtract(CrossSection.circle(p.inner / 2, segments(p.d))), p.h);
    case "prism": return push(M, CrossSection.circle(p.d / 2, p.sides), p.h);
    case "slot": {
      const r = p.width / 2, half = Math.max(p.length / 2 - r, 0);
      const ends = [CrossSection.circle(r, segments(p.width)).translate([-half, 0]), CrossSection.circle(r, segments(p.width)).translate([half, 0])];
      const cross = CrossSection.hull(ends);
      ends.forEach((e) => e.delete());
      return push(M, cross, p.h);
    }
    case "extrude": return push(M, rounded(M, new CrossSection([p.points], "EvenOdd"), p.round ?? 0), p.h);
    case "revolve": {
      const cross = new CrossSection([p.profile], "EvenOdd");
      const solid = cross.revolve(segments(2 * Math.max(...p.profile.map(([r]) => r))));
      cross.delete();
      return solid;
    }
    case "gear": {
      let cross = new CrossSection([gearOutline(p.teeth, p.module)], "Positive");
      if (p.bore) {
        const next = cross.subtract(CrossSection.circle(p.bore / 2, segments(p.bore)));
        cross.delete();
        cross = next;
      }
      return push(M, cross, p.h);
    }
    case "hole": {
      // Drilled downwards from "at": the solid hangs below z = 0.
      const depth = p.depth ?? MAX_THROUGH;
      const over = 0.01;
      let tool = Manifold.cylinder(depth + over, p.d / 2, p.d / 2, segments(p.d)).translate([0, 0, -depth]);
      const add = (extra) => { const next = tool.add(extra); tool.delete(); extra.delete(); tool = next; };
      if (p.counterbore) add(Manifold.cylinder(p.counterbore.depth + over, p.counterbore.d / 2, p.counterbore.d / 2, segments(p.counterbore.d)).translate([0, 0, -p.counterbore.depth]));
      if (p.countersink > p.d) {
        const h = (p.countersink - p.d) / 2; // 90 degrees
        add(Manifold.cylinder(h + over, p.d / 2, p.countersink / 2 + over, segments(p.countersink)).translate([0, 0, -h]));
      }
      return tool;
    }
    case "text": {
      const cross = new CrossSection(lettering(M, p).flat(), "EvenOdd");
      return push(M, cross, p.h);
    }
    default: throw new Error(`no shape ${p.shape}`);
  }
}

export const MAX_THROUGH = 2000; // a hole without "depth" goes through everything below it
