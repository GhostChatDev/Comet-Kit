// One recipe part -> smooth Manifold solid at its recipe position (no voxels).
import { AXES, axisVector } from "./copies.mjs";

export const QUALITY = 48; // circle segments for cylinders, cones and spheres

function alignZ(m, along) {
  // Manifold cylinders/cones point along +z from z=0..height. Rotate +z onto `along`.
  if (along === "x") return m.rotate(axisVector("y", 90)); // +z -> +x
  if (along === "y") return m.rotate(axisVector("x", -90)); // +z -> +y
  return m;
}

function fitToAt(m, at) {
  const bb = m.boundingBox();
  return m.translate(at.map((a, i) => a - bb.min[i]));
}

export function partSolid(M, part) {
  const { Manifold, CrossSection } = M;
  const [sx, sy, sz] = part.size;
  const size = { x: sx, y: sy, z: sz };
  const along = part.along || "z";
  const kind = part.shape;
  let m;

  if (kind === "sphere") {
    m = Manifold.sphere(1, QUALITY).scale([sx / 2, sy / 2, sz / 2]);
  } else if (kind === "gable") {
    // Ridge runs along x or y; cross-section is a triangle of width w and height sz.
    const ridge = along === "z" ? "y" : along;
    const w = size[ridge === "y" ? "x" : "y"];
    const depth = size[ridge];
    const tri = new CrossSection([[[-w / 2, 0], [w / 2, 0], [0, sz]]]);
    // Map cross-section u -> hAxis, v (up) -> +z, extrusion -> +ridge, det = +1.
    const m4 = ridge === "y"
      ? [-1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1] // u->-x, v->+z, ext->+y
      : [0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 1]; // u->+y, v->+z, ext->+x
    m = Manifold.extrude(tri, depth).transform(m4);
    tri.delete();
  } else {
    // box, cylinder or cone: cross-section width tapers from 1 at the foot to `top` at far end.
    const top = part.top ?? (kind === "cone" ? 0 : 1);
    const [a, b] = [0, 1, 2].filter((i) => i !== AXES[along]);
    const len = size[along];
    const ra = (part.shape === "box" ? size[a] / 2 : size[a] / 2);
    const rb = size[b] / 2;
    let prim = Manifold.cylinder(len, 1, top, QUALITY, false);
    // Tapered box is a square cross-section scaled to (sx, sy) before rotating onto `along`.
    if (kind === "box") {
      // Cross-section half-extents before taper are sx/2 and sy/2 on axes a and b.
      const halfA = size[a] / 2;
      const halfB = size[b] / 2;
      // Approximate a square cross-section by a 4-sided prism rotated 45 degrees,
      // OR scale exact square prism: use CrossSection square extruded with scaleTop.
      prim.delete();
      const sq = new CrossSection([[ [-halfA, -halfB], [halfA, -halfB], [halfA, halfB], [-halfA, halfB] ]]);
      prim = Manifold.extrude(sq, len, undefined, 0, top, false);
      sq.delete();
      // extrude scaleTop is around centroid (0,0) since sq is centred: exact taper.
      m = fitToAt(alignZ(prim, along), part.at);
      prim.delete();
      return m;
    }
    m = prim.scale([ra, rb, 1]);
    prim.delete();
  }
  m = fitToAt(alignZ(m, along), part.at);
  return m;
}
