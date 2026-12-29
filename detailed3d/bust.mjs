// Lantern-keeper bust builder: builds named parts from a recipe preset.
// Shape first (anatomical rings & curves), then flush thickness, folds, harness, face features, and bronze trim.
import { SILHOUETTES, foldHeight, smoothstep, sampleCurve } from "./recipes.mjs";
import { buildLoftedShell, buildThickShell, buildEllipsoid, buildTube, mergeMeshes } from "./mesh.mjs";

/** Control points for the hero torso/shoulder cloak (shared by leather harness so straps lie flush). */
function cloakControl(spec) {
  const { width, depth } = spec.shoulders;
  return [
    [0.00, width * 0.46, depth * 0.46, 0, -0.02],
    [0.28, width * 0.54, depth * 0.54, 0, 0.01],
    [0.62, width * 0.64, depth * 0.58, 0, 0.02],
    [0.84, width * 0.52, depth * 0.50, 0, 0.00],
    [0.94, spec.collar.radius * 0.96, spec.collar.radius * 0.90, 0, -0.01],
    [1.00, spec.collar.radius * 0.80, spec.collar.radius * 0.78, 0, -0.02],
  ];
}

const CLOAK_Y_MIN = -0.92;
const CLOAK_Y_MAX = 0.36;

/** Exact point on the sculpted cloak surface at angle `a` (0 = +Z front) and height `t` (0..1). */
function cloakSurfacePoint(spec, a, t, radialOffset = 0) {
  const [rx, rz, cy, cz] = sampleCurve(cloakControl(spec), t);
  const { drop } = spec.shoulders;
  const { folds, depth: foldDepth, sweep } = spec.cloak;
  const baseX = Math.sin(a) * rx;
  const baseZ = Math.cos(a) * rz + (cz || 0);
  const baseY = CLOAK_Y_MIN + (CLOAK_Y_MAX - CLOAK_Y_MIN) * t + (cy || 0);
  const side = Math.abs(Math.sin(a));
  const shoulderY = -side * side * drop * 0.72 * smoothstep(0.55, 0.96, t);
  const wave = Math.sin(a * folds + (1 - t) * 0.55);
  const ridge = foldHeight(wave, 0.55, foldDepth * 0.58, 1 - smoothstep(0.72, 1.0, t) * 0.85);
  const frontChest = Math.max(0, Math.cos(a)) * Math.sin(t * Math.PI) * 0.06;
  const backSweep = Math.max(0, -Math.cos(a)) * (1 - t) * sweep * 0.38;
  const r = Math.hypot(baseX, baseZ) || 1;
  const disp = ridge + radialOffset;
  return [
    baseX + (baseX / r) * disp,
    baseY + shoulderY,
    baseZ + (baseZ / r) * disp + frontChest - backSweep,
  ];
}

/** Build head mesh from cross-section control curves + landmark sculpting. */
function buildHead(spec, res) {
  const { width, depth, jaw, brow, nose, cheek, height } = spec.head;
  const control = [
    [0.00, 0.16 * jaw, 0.19 * jaw, 0.0, 0.05],
    [0.12, 0.30 * jaw, 0.33 * jaw, 0.0, 0.06],
    [0.32, 0.40 * width, 0.43 * depth, 0.0, 0.04],
    [0.54, 0.44 * width, 0.47 * depth, 0.0, 0.02],
    [0.74, 0.45 * width, 0.48 * depth, 0.0, 0.00],
    [0.90, 0.37 * width, 0.39 * depth, 0.0, -0.02],
    [1.00, 0.02, 0.02, 0.0, -0.02],
  ];
  return buildLoftedShell({
    control,
    rows: res.headRows,
    segs: res.headSegs,
    yMin: 0.44,
    yMax: 0.44 + height,
    capStart: true,
    capEnd: true,
    deform: (x, y, z, a, t) => {
      const front = Math.max(0, Math.cos(a));
      const browBump = Math.exp(-(((t - 0.64) / 0.07) ** 2)) * Math.pow(front, 2.2) * brow * 1.15;
      const socket = -Math.exp(-(((t - 0.55) / 0.06) ** 2))
        * (Math.exp(-(((a - 0.39) / 0.16) ** 2)) + Math.exp(-(((a + 0.39) / 0.16) ** 2))) * 0.045;
      const cheekBump = Math.exp(-(((t - 0.40) / 0.10) ** 2))
        * (Math.exp(-(((a - 0.58) / 0.24) ** 2)) + Math.exp(-(((a + 0.58) / 0.24) ** 2))) * cheek * 1.25;
      const noseRidge = Math.exp(-(((t - 0.45) / 0.12) ** 2)) * Math.exp(-((a / 0.11) ** 2)) * nose * 1.2;
      const chinBump = Math.exp(-(((t - 0.12) / 0.08) ** 2)) * Math.pow(front, 3) * 0.065;
      const dz = browBump + socket + cheekBump + noseRidge + chinBump;
      return [x + (x >= 0 ? 1 : -1) * cheekBump * 0.25, y, z + dz];
    },
  });
}

/** Build neck connecting shoulders smoothly to jaw base. */
function buildNeck(spec, res) {
  const { radius, height } = spec.neck;
  const control = [
    [0.0, radius * 1.32, radius * 1.20, 0, -0.02],
    [0.40, radius * 1.02, radius * 0.96, 0, 0.0],
    [0.82, radius * 0.92, radius * 0.90, 0, 0.02],
    [1.0, radius * 0.98, radius * 0.95, 0, 0.03],
  ];
  return buildLoftedShell({
    control,
    rows: res.neckRows,
    segs: res.neckSegs,
    yMin: 0.20,
    yMax: 0.22 + height + 0.10,
    capStart: true,
    capEnd: true,
  });
}

/** Build sculpted torso/cloak shell from the shared cloak surface function. */
function buildCloak(spec, res) {
  return buildLoftedShell({
    control: cloakControl(spec),
    rows: res.cloakRows,
    segs: res.cloakSegs,
    yMin: CLOAK_Y_MIN,
    yMax: CLOAK_Y_MAX,
    uScale: 2,
    vScale: 1,
    capStart: true,
    capEnd: true,
    deform: (_x, _y, _z, a, t) => cloakSurfacePoint(spec, a, t, 0),
  });
}

/** Build thick flared collar with real rolled rim (open at front V for the clasp). */
function buildCollar(spec, res) {
  const { height, radius, flare, thick, openAngle } = spec.collar;
  const control = [
    [0.0, radius * 1.02, radius * 0.96, 0, -0.02],
    [0.48, radius * (1.02 + flare * 0.42), radius * (0.98 + flare * 0.36), 0, -0.03],
    [1.0, radius * (1.10 + flare * 0.92), radius * (1.04 + flare * 0.82), 0, -0.05],
  ];
  return buildThickShell(
    {
      control,
      rows: res.collarRows,
      segs: res.collarSegs,
      yMin: 0.16,
      yMax: 0.16 + height,
      arcStart: openAngle,
      arcEnd: Math.PI * 2 - openAngle,
      uScale: 2,
      vScale: 1,
      deform: (x, y, z, a, t) => {
        const backDip = Math.max(0, -Math.cos(a)) * 0.10 * t;
        const seamFold = foldHeight(Math.sin(a * 4), 0.42, 0.018, t);
        const r = Math.hypot(x, z) || 1;
        return [x + (x / r) * seamFold, y + backDip, z + (z / r) * seamFold];
      },
    },
    thick * 0.85,
  );
}

/** Build leather harness straps lying flush directly along the cloak surface (no floating loops). */
function buildLeather(spec) {
  const parts = [];
  for (const dir of [-1, 1]) {
    const pts = [];
    for (let i = 0; i <= 18; i += 1) {
      const s = i / 18;
      // Draped from front clasp area up across the shoulder cap and down the back.
      const a = dir * (0.24 + s * 2.15);
      const t = 0.72 + Math.sin(s * Math.PI) * 0.22 - s * 0.44;
      pts.push(cloakSurfacePoint(spec, a, Math.max(0.08, Math.min(0.95, t)), 0.018));
    }
    parts.push(buildTube(pts, 0.036, 10));
  }
  // Curved collar band hugging neckline.
  const neckBand = [];
  for (let i = 0; i <= 26; i += 1) {
    const a = 0.22 + (i / 26) * (Math.PI * 2 - 0.44);
    neckBand.push([Math.sin(a) * (spec.collar.radius * 0.99), 0.21, Math.cos(a) * (spec.collar.radius * 0.95) - 0.01]);
  }
  parts.push(buildTube(neckBand, 0.038, 10));
  // Lower leather chest belt wrapping flush around the torso.
  const beltPts = [];
  for (let i = 0; i < 32; i += 1) {
    const a = (i / 32) * Math.PI * 2;
    beltPts.push(cloakSurfacePoint(spec, a, 0.24, 0.018));
  }
  parts.push(buildTube(beltPts, 0.038, 10, { closed: true }));
  return mergeMeshes(parts);
}

/** Build bronze clasp, rivets, lantern frame, and plinth rim hugging the bust base. */
function buildBronze(spec) {
  const parts = [];
  const { size } = spec.clasp;
  const frontAnchor = cloakSurfacePoint(spec, 0, 0.80, 0.055);
  const cz = frontAnchor[2];
  const cy = frontAnchor[1] + 0.04;
  // Clasp outer ring.
  const ringPts = [];
  for (let i = 0; i < 20; i += 1) {
    const a = (i / 20) * Math.PI * 2;
    ringPts.push([Math.cos(a) * size, cy + Math.sin(a) * size, cz]);
  }
  parts.push(buildTube(ringPts, size * 0.22, 10, { closed: true }));
  parts.push(buildTube([[-size * 1.12, cy, cz + 0.012], [size * 1.12, cy, cz + 0.012]], size * 0.14, 8));
  // Small bronze cap & base cup framing the glowing lantern gem.
  const lampPos = cloakSurfacePoint(spec, 0, 0.60, 0.085);
  parts.push(buildEllipsoid(lampPos[0], lampPos[1] + 0.09, lampPos[2], 0.068, 0.025, 0.068, 14, 8));
  parts.push(buildEllipsoid(lampPos[0], lampPos[1] - 0.09, lampPos[2], 0.058, 0.022, 0.058, 14, 8));
  // Rivets spaced evenly along the collar front lapels.
  for (const dir of [-1, 1]) {
    for (let k = 0; k < 4; k += 1) {
      const a = dir * (spec.collar.openAngle + 0.08 + k * 0.20);
      const y = 0.24 + k * 0.065;
      const r = spec.collar.radius * 1.07;
      parts.push(buildEllipsoid(Math.sin(a) * r, y, Math.cos(a) * r - 0.01, 0.028, 0.028, 0.028, 8, 6));
    }
  }
  // Base plinth ring fitting exact lower cloak rim.
  const plinthPts = [];
  for (let i = 0; i < 32; i += 1) {
    const a = (i / 32) * Math.PI * 2;
    plinthPts.push(cloakSurfacePoint(spec, a, 0.04, 0.025));
  }
  parts.push(buildTube(plinthPts, 0.05, 10, { closed: true }));
  return mergeMeshes(parts);
}

/** Build headgear sitting cleanly on the upper cranium above the brow/eyes. */
function buildHeadgear(spec, res) {
  const { kind, brim, crown } = spec.headgear;
  const hw = spec.head.width, hd = spec.head.depth;
  if (kind === "hood") {
    const control = [
      [0.0, hw * 0.62, hd * 0.66, 0, -0.05],
      [0.36, hw * 0.70, hd * 0.74, 0, -0.06],
      [0.74, hw * 0.64, hd * 0.68, 0, -0.10],
      [1.0, hw * 0.16, hd * 0.24, 0, -0.32],
    ];
    return {
      material: "cloth",
      mesh: buildThickShell(
        {
          control,
          rows: res.hatRows,
          segs: res.hatSegs,
          yMin: 0.36,
          yMax: 1.08 + crown,
          arcStart: 0.80,
          arcEnd: Math.PI * 2 - 0.80,
          deform: (x, y, z, a, t) => [x, y + Math.cos(a) * 0.06, z - t * brim * 0.42],
        },
        0.05,
      ),
    };
  }
  if (kind === "helm") {
    const control = [
      [0.0, hw * 0.56, hd * 0.60, 0, 0.02],
      [0.24, hw * 0.57, hd * 0.60, 0, 0.0],
      [0.64, hw * 0.53, hd * 0.55, 0, -0.02],
      [0.92, hw * 0.28, hd * 0.30, 0, -0.02],
      [1.0, 0.02, 0.02, 0, -0.02],
    ];
    const dome = buildLoftedShell({
      control,
      rows: res.hatRows,
      segs: res.hatSegs,
      yMin: 1.18,
      yMax: 1.24 + crown,
      capStart: true,
      capEnd: true,
      deform: (x, y, z, a) => [x, y - Math.cos(a) * 0.03, z],
    });
    const crest = buildTube([[0, 1.32, 0.46], [0, 1.56 + crown * 0.22, 0.05], [0, 1.36, -0.44]], 0.045, 10);
    return { material: "bronze", mesh: mergeMeshes([dome, crest]) };
  }
  // Keeper cap perched cleanly above the brow with a modest forward brim.
  const control = [
    [0.0, hw * 0.56 + brim * 0.25, hd * 0.59 + brim * 0.30, 0, 0.02],
    [0.16, hw * 0.54, hd * 0.57, 0, 0.01],
    [0.58, hw * 0.57, hd * 0.60, 0, -0.02],
    [0.88, hw * 0.44, hd * 0.46, 0, -0.03],
    [1.0, 0.02, 0.02, 0, -0.03],
  ];
  return {
    material: "leather",
    mesh: buildLoftedShell({
      control,
      rows: res.hatRows,
      segs: res.hatSegs,
      yMin: 1.20,
      yMax: 1.22 + crown,
      capStart: true,
      capEnd: true,
      deform: (x, y, z, a, t) => {
        const frontPeak = Math.max(0, Math.cos(a)) * (1 - smoothstep(0.0, 0.28, t)) * brim * 0.90;
        return [x, y - Math.cos(a) * 0.025, z + frontPeak];
      },
    }),
  };
}

/** Build one complete bust as named parts ready for PBR GLB export. */
export function buildBust(presetId = "beacon", { detail = "low" } = {}) {
  const spec = SILHOUETTES[presetId] || SILHOUETTES.beacon;
  const res = detail === "high"
    ? { headRows: 34, headSegs: 48, neckRows: 16, neckSegs: 28, cloakRows: 28, cloakSegs: 52, collarRows: 18, collarSegs: 44, hatRows: 20, hatSegs: 40 }
    : { headRows: 26, headSegs: 36, neckRows: 12, neckSegs: 22, cloakRows: 22, cloakSegs: 40, collarRows: 14, collarSegs: 32, hatRows: 16, hatSegs: 32 };

  const head = buildHead(spec, res);
  const neck = buildNeck(spec, res);
  const cloak = buildCloak(spec, res);
  const collar = buildCollar(spec, res);
  const leather = buildLeather(spec);
  const bronze = buildBronze(spec);
  const headgear = buildHeadgear(spec, res);

  // Visible sculpted facial features: nose tip, ears, eyes, eyebrows, hair & tailored beard.
  const hw = spec.head.width, hd = spec.head.depth, hh = spec.head.height;
  const eyeY = 0.44 + hh * 0.55;
  const eyeZ = 0.43 * hd + 0.032;
  const eyeL = buildEllipsoid(-0.165 * hw, eyeY, eyeZ, 0.052, 0.038, 0.036, 14, 10);
  const eyeR = buildEllipsoid(0.165 * hw, eyeY, eyeZ, 0.052, 0.038, 0.036, 14, 10);
  const noseTip = buildEllipsoid(0, 0.44 + hh * 0.41, 0.45 * hd + 0.11, 0.058, 0.068, 0.088, 12, 10);
  const earL = buildEllipsoid(-0.45 * hw, 0.44 + hh * 0.49, -0.02, 0.052, 0.105, 0.072, 10, 8);
  const earR = buildEllipsoid(0.45 * hw, 0.44 + hh * 0.49, -0.02, 0.052, 0.105, 0.072, 10, 8);
  const browL = buildTube([[-0.24 * hw, eyeY + 0.075, eyeZ - 0.015], [-0.08 * hw, eyeY + 0.068, eyeZ + 0.025]], 0.028, 8);
  const browR = buildTube([[0.08 * hw, eyeY + 0.068, eyeZ + 0.025], [0.24 * hw, eyeY + 0.075, eyeZ - 0.015]], 0.028, 8);
  const hairBack = buildEllipsoid(0, 0.44 + hh * 0.60, -0.15, 0.44 * hw, 0.34 * hh, 0.38 * hd, 18, 12);
  const moustache = buildTube([[-0.18 * hw, 0.44 + hh * 0.28, 0.38 * hd + 0.07], [0, 0.44 + hh * 0.31, 0.42 * hd + 0.09], [0.18 * hw, 0.44 + hh * 0.28, 0.38 * hd + 0.07]], 0.036, 8);
  const beard = buildEllipsoid(0, 0.44 + hh * 0.12, 0.21 * hd, 0.30 * hw, 0.17 * hh, 0.26 * hd, 16, 10);

  // Glowing lantern gem suspended cleanly in front of the chest between its bronze cups.
  const lampPos = cloakSurfacePoint(spec, 0, 0.60, 0.085);
  const lamp = buildEllipsoid(lampPos[0], lampPos[1], lampPos[2], 0.064, 0.086, 0.064, 14, 10);

  const parts = [
    { name: "head", material: "skin", mesh: mergeMeshes([head, neck, noseTip, earL, earR]) },
    { name: "hair", material: "hair", mesh: mergeMeshes([hairBack, beard, moustache, browL, browR]) },
    { name: "eyes", material: "eye", mesh: mergeMeshes([eyeL, eyeR]) },
    { name: "cloak", material: "cloth", mesh: cloak },
    { name: "collar", material: "cloth", mesh: collar },
    { name: "leather_trim", material: "leather", mesh: leather },
    { name: "bronze_clasp", material: "bronze", mesh: bronze },
    { name: "headgear", material: headgear.material, mesh: headgear.mesh },
    { name: "lantern_gem", material: "lantern", mesh: lamp, emissive: true },
  ];

  let minY = Infinity, maxY = -Infinity, triCount = 0;
  for (const p of parts) {
    triCount += p.mesh.idx.length / 3;
    for (let i = 1; i < p.mesh.pos.length; i += 3) {
      minY = Math.min(minY, p.mesh.pos[i]);
      maxY = Math.max(maxY, p.mesh.pos[i]);
    }
  }
  const scale = 0.24 / Math.max(0.01, maxY - minY);
  for (const p of parts) {
    for (let i = 0; i < p.mesh.pos.length; i += 3) {
      p.mesh.pos[i] *= scale;
      p.mesh.pos[i + 1] = (p.mesh.pos[i + 1] - minY) * scale;
      p.mesh.pos[i + 2] *= scale;
    }
  }
  return { spec, parts, triCount, heightM: 0.24 };
}
