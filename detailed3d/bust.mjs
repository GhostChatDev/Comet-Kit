// Lantern-keeper bust builder: builds named parts from a recipe preset.
// Shape first (rings & curves), then thickness (collar/rim), folds, seams/stitches, and bronze trim.
import { SILHOUETTES, foldHeight, smoothstep, clamp } from "./recipes.mjs";
import { buildLoftedShell, buildThickShell, buildEllipsoid, buildTube, mergeMeshes } from "./mesh.mjs";

/** Build head mesh from cross-section control curves + landmark sculpting (brow, nose, cheek, jaw). */
function buildHead(spec, res) {
  const { width, depth, jaw, brow, nose, cheek, height } = spec.head;
  const control = [
    [0.00, 0.24 * jaw, 0.26 * jaw, 0.0, 0.02],
    [0.14, 0.34 * jaw, 0.37 * jaw, 0.0, 0.06],
    [0.32, 0.42 * width, 0.44 * depth, 0.0, 0.05],
    [0.54, 0.47 * width, 0.48 * depth, 0.0, 0.02],
    [0.74, 0.48 * width, 0.49 * depth, 0.0, 0.00],
    [0.90, 0.39 * width, 0.40 * depth, 0.0, -0.02],
    [1.00, 0.02, 0.02, 0.0, -0.02],
  ];
  return buildLoftedShell({
    control,
    rows: res.headRows,
    segs: res.headSegs,
    yMin: 0.42,
    yMax: 0.42 + height,
    capStart: true,
    capEnd: true,
    deform: (x, y, z, a, t) => {
      // Angle a = 0 is straight ahead (+Z).
      const front = Math.max(0, Math.cos(a));
      const side = Math.abs(Math.sin(a));
      const browBump = Math.exp(-(((t - 0.62) / 0.075) ** 2)) * Math.pow(front, 2.5) * brow;
      const socket = -Math.exp(-(((t - 0.54) / 0.06) ** 2))
        * (Math.exp(-(((a - 0.38) / 0.16) ** 2)) + Math.exp(-(((a + 0.38) / 0.16) ** 2))) * 0.06;
      const cheekBump = Math.exp(-(((t - 0.41) / 0.10) ** 2))
        * (Math.exp(-(((a - 0.58) / 0.24) ** 2)) + Math.exp(-(((a + 0.58) / 0.24) ** 2))) * cheek;
      const noseBridge = Math.exp(-(((t - 0.45) / 0.12) ** 2)) * Math.exp(-((a / 0.13) ** 2)) * nose * (1 - smoothstep(0.32, 0.56, t) * 0.25);
      const chinBump = Math.exp(-(((t - 0.13) / 0.08) ** 2)) * Math.pow(front, 3) * 0.055;
      const mouthDip = -Math.exp(-(((t - 0.27) / 0.032) ** 2)) * Math.exp(-((a / 0.26) ** 2)) * 0.028;
      const skullFlat = side * smoothstep(0.45, 0.72, t) * -0.02;
      const dz = browBump + socket + cheekBump + noseBridge + chinBump + mouthDip;
      const dx = (x >= 0 ? 1 : -1) * (skullFlat + cheekBump * 0.35);
      return [x + dx, y, z + dz];
    },
  });
}

/** Build neck connecting shoulders smoothly to jaw base. */
function buildNeck(spec, res) {
  const { radius, height } = spec.neck;
  const control = [
    [0.0, radius * 1.24, radius * 1.15, 0, -0.02],
    [0.35, radius * 1.02, radius * 0.98, 0, 0.0],
    [0.78, radius * 0.96, radius * 0.94, 0, 0.02],
    [1.0, radius * 1.04, radius * 1.00, 0, 0.03],
  ];
  return buildLoftedShell({
    control,
    rows: res.neckRows,
    segs: res.neckSegs,
    yMin: 0.22,
    yMax: 0.22 + height + 0.08,
    capStart: true,
    capEnd: true,
  });
}

/** Build torso and broad shoulders with authored cloth pull-point folds. */
function buildCloak(spec, res) {
  const { width, depth, drop } = spec.shoulders;
  const { folds, depth: foldDepth, sweep } = spec.cloak;
  const control = [
    [0.00, width * 0.66, depth * 0.64, 0, 0.0],
    [0.24, width * 0.74, depth * 0.72, 0, 0.02],
    [0.58, width * 0.80, depth * 0.70, 0, 0.01],
    [0.84, width * 0.56, depth * 0.54, 0, -0.01],
    [1.00, spec.collar.radius * 0.92, spec.collar.radius * 0.86, 0, -0.02],
  ];
  return buildLoftedShell({
    control,
    rows: res.cloakRows,
    segs: res.cloakSegs,
    yMin: -0.92,
    yMax: 0.36,
    uScale: 2,
    vScale: 1.5,
    capStart: true,
    capEnd: true,
    deform: (x, y, z, a, t) => {
      // Shoulder droop on sides (+X/-X) + folds radiating from the clasp/collar pull points.
      const side = Math.abs(Math.sin(a));
      const shoulderY = -side * side * drop * smoothstep(0.45, 0.95, t);
      const wave = Math.sin(a * folds + (1 - t) * 1.4);
      const ridge = foldHeight(Math.abs(wave) - 1, 0.42, foldDepth, 1 - smoothstep(0.75, 1.0, t) * 0.65);
      const frontPull = Math.exp(-(((a) / 0.55) ** 2)) * (1 - t) * sweep * 0.25;
      const backSweep = Math.max(0, -Math.cos(a)) * (1 - t) * sweep * 0.55;
      const r = Math.hypot(x, z) || 1;
      const disp = ridge * 1.15 - (1 - t) * 0.015;
      return [
        x + (x / r) * disp,
        y + shoulderY,
        z + (z / r) * disp + frontPull - backSweep,
      ];
    },
  });
}

/** Build thick flared collar with real rolled rim (open at front V for the clasp). */
function buildCollar(spec, res) {
  const { height, radius, flare, thick, openAngle } = spec.collar;
  const control = [
    [0.0, radius * 1.10, radius * 1.05, 0, -0.02],
    [0.45, radius * (1.08 + flare * 0.45), radius * (1.05 + flare * 0.38), 0, -0.03],
    [1.0, radius * (1.16 + flare), radius * (1.10 + flare * 0.85), 0, -0.05],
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
        const backDip = Math.max(0, -Math.cos(a)) * 0.09 * t;
        const seamFold = foldHeight(Math.sin(a * 5), 0.38, 0.025, t);
        const r = Math.hypot(x, z) || 1;
        return [x + (x / r) * seamFold, y + backDip, z + (z / r) * seamFold];
      },
    },
    thick,
  );
}

/** Build leather harness straps across shoulders + belt rim along base bust plinth. */
function buildLeather(spec) {
  const parts = [];
  const { width, depth } = spec.shoulders;
  for (const dir of [-1, 1]) {
    const pts = [];
    for (let i = 0; i <= 14; i += 1) {
      const t = i / 14;
      const a = dir * (0.28 + t * 0.95);
      const y = -0.35 + Math.sin(t * Math.PI) * 0.62;
      const rx = width * (0.52 + 0.12 * Math.sin(t * Math.PI));
      const rz = depth * 0.56;
      pts.push([Math.sin(a) * rx, y, Math.cos(a) * rz + 0.05]);
    }
    parts.push(buildTube(pts, 0.048, 10));
  }
  // Curved collar band hugging neckline.
  const neckBand = [];
  for (let i = 0; i <= 24; i += 1) {
    const a = 0.25 + (i / 24) * (Math.PI * 2 - 0.5);
    neckBand.push([Math.sin(a) * (spec.collar.radius * 1.04), 0.24, Math.cos(a) * (spec.collar.radius * 1.0) - 0.01]);
  }
  parts.push(buildTube(neckBand, 0.042, 10));
  return mergeMeshes(parts);
}

/** Build bronze clasp, shoulder rivets, collar piping, and small lantern crest. */
function buildBronze(spec) {
  const parts = [];
  const { size, offsetZ } = spec.clasp;
  const cz = spec.collar.radius * 0.92 + offsetZ + 0.06;
  // Clasp outer ring.
  const ringPts = [];
  for (let i = 0; i < 20; i += 1) {
    const a = (i / 20) * Math.PI * 2;
    ringPts.push([Math.cos(a) * size, 0.12 + Math.sin(a) * size, cz]);
  }
  parts.push(buildTube(ringPts, size * 0.24, 10, { closed: true }));
  // Clasp cross pin.
  parts.push(buildTube([[-size * 1.15, 0.12, cz + 0.015], [size * 1.15, 0.12, cz + 0.015]], size * 0.16, 8));
  // Rivets spaced evenly by arc length along the collar front edges.
  for (const dir of [-1, 1]) {
    for (let k = 0; k < 4; k += 1) {
      const a = dir * (spec.collar.openAngle + 0.08 + k * 0.22);
      const y = 0.26 + k * 0.06;
      const r = spec.collar.radius * 1.14;
      parts.push(buildEllipsoid(Math.sin(a) * r, y, Math.cos(a) * r - 0.01, 0.032, 0.032, 0.032, 8, 6));
    }
  }
  // Base plinth ring.
  const plinthPts = [];
  const pw = spec.shoulders.width * 0.68, pd = spec.shoulders.depth * 0.66;
  for (let i = 0; i < 28; i += 1) {
    const a = (i / 28) * Math.PI * 2;
    plinthPts.push([Math.sin(a) * pw, -0.88, Math.cos(a) * pd]);
  }
  parts.push(buildTube(plinthPts, 0.055, 10, { closed: true }));
  return mergeMeshes(parts);
}

/** Build headgear tailored to each of the three silhouette presets. */
function buildHeadgear(spec, res) {
  const { kind, brim, crown, tilt } = spec.headgear;
  const hw = spec.head.width, hd = spec.head.depth;
  if (kind === "hood") {
    const control = [
      [0.0, hw * 0.64, hd * 0.66, 0, -0.04],
      [0.35, hw * 0.72, hd * 0.76, 0, -0.06],
      [0.72, hw * 0.66, hd * 0.70, 0, -0.10],
      [1.0, hw * 0.16, hd * 0.26, 0, -0.32],
    ];
    return {
      material: "cloth",
      mesh: buildThickShell(
        {
          control,
          rows: res.hatRows,
          segs: res.hatSegs,
          yMin: 0.34,
          yMax: 0.92 + crown,
          arcStart: 0.72,
          arcEnd: Math.PI * 2 - 0.72,
          deform: (x, y, z, a, t) => [x, y + Math.cos(a) * tilt, z - t * brim * 0.45],
        },
        0.055,
      ),
    };
  }
  if (kind === "helm") {
    const control = [
      [0.0, hw * 0.54, hd * 0.57, 0, 0.02],
      [0.25, hw * 0.55, hd * 0.58, 0, 0.0],
      [0.65, hw * 0.51, hd * 0.53, 0, -0.02],
      [0.92, hw * 0.28, hd * 0.30, 0, -0.02],
      [1.0, 0.02, 0.02, 0, -0.02],
    ];
    const dome = buildLoftedShell({
      control,
      rows: res.hatRows,
      segs: res.hatSegs,
      yMin: 0.96,
      yMax: 1.08 + crown,
      capStart: true,
      capEnd: true,
      deform: (x, y, z, a) => [x, y + Math.cos(a) * tilt, z],
    });
    const crest = buildTube([[0, 1.12, 0.46], [0, 1.44 + crown * 0.2, 0.08], [0, 1.24, -0.44]], 0.045, 10);
    return { material: "bronze", mesh: mergeMeshes([dome, crest]) };
  }
  // Keeper cap + slight peak brim.
  const control = [
    [0.0, hw * 0.58 + brim * 0.4, hd * 0.60 + brim * 0.55, 0, 0.04],
    [0.14, hw * 0.53, hd * 0.55, 0, 0.02],
    [0.58, hw * 0.55, hd * 0.58, 0, -0.01],
    [0.90, hw * 0.42, hd * 0.44, 0, -0.02],
    [1.0, 0.02, 0.02, 0, -0.02],
  ];
  return {
    material: "leather",
    mesh: buildLoftedShell({
      control,
      rows: res.hatRows,
      segs: res.hatSegs,
      yMin: 1.00,
      yMax: 1.06 + crown,
      capStart: true,
      capEnd: true,
      deform: (x, y, z, a, t) => {
        const frontPeak = Math.max(0, Math.cos(a)) * (1 - smoothstep(0.0, 0.25, t)) * brim * 0.85;
        return [x, y + Math.cos(a) * tilt, z + frontPeak];
      },
    }),
  };
}

/** Build one complete bust as named parts ready for PBR GLB export. */
export function buildBust(presetId = "beacon", { detail = "low" } = {}) {
  const spec = SILHOUETTES[presetId] || SILHOUETTES.beacon;
  const res = detail === "high"
    ? { headRows: 34, headSegs: 48, neckRows: 16, neckSegs: 28, cloakRows: 28, cloakSegs: 52, collarRows: 18, collarSegs: 44, hatRows: 20, hatSegs: 40 }
    : { headRows: 24, headSegs: 34, neckRows: 12, neckSegs: 22, cloakRows: 20, cloakSegs: 38, collarRows: 12, collarSegs: 30, hatRows: 14, hatSegs: 28 };

  const head = buildHead(spec, res);
  const neck = buildNeck(spec, res);
  const cloak = buildCloak(spec, res);
  const collar = buildCollar(spec, res);
  const leather = buildLeather(spec);
  const bronze = buildBronze(spec);
  const headgear = buildHeadgear(spec, res);

  // Eyes placed into recessed sockets.
  const eyeZ = 0.42 * spec.head.depth + 0.03;
  const eyeL = buildEllipsoid(-0.17 * spec.head.width, 0.42 + spec.head.height * 0.54, eyeZ, 0.056, 0.044, 0.044, 14, 10);
  const eyeR = buildEllipsoid(0.17 * spec.head.width, 0.42 + spec.head.height * 0.54, eyeZ, 0.056, 0.044, 0.044, 14, 10);
  // Subtle brows and short beard/hair mass anchoring the head from side and back.
  const hairBack = buildEllipsoid(0, 0.42 + spec.head.height * 0.62, -0.14, 0.45 * spec.head.width, 0.36 * spec.head.height, 0.40 * spec.head.depth, 18, 12);
  const beard = buildEllipsoid(0, 0.42 + spec.head.height * 0.14, 0.24 * spec.head.depth, 0.26 * spec.head.width, 0.18 * spec.head.height, 0.22 * spec.head.depth, 16, 10);
  // Small glowing lantern pendant hung below the clasp.
  const lamp = buildEllipsoid(0, -0.12, spec.collar.radius * 0.92 + spec.clasp.offsetZ + 0.14, 0.078, 0.105, 0.078, 14, 10);

  const parts = [
    { name: "head", material: "skin", mesh: mergeMeshes([head, neck]) },
    { name: "hair", material: "hair", mesh: mergeMeshes([hairBack, beard]) },
    { name: "eyes", material: "eye", mesh: mergeMeshes([eyeL, eyeR]) },
    { name: "cloak", material: "cloth", mesh: cloak },
    { name: "collar", material: "cloth", mesh: collar },
    { name: "leather_trim", material: "leather", mesh: leather },
    { name: "bronze_clasp", material: "bronze", mesh: bronze },
    { name: "headgear", material: headgear.material, mesh: headgear.mesh },
    { name: "lantern_gem", material: "lantern", mesh: lamp, emissive: true },
  ];

  // Ensure bounding box bottom sits cleanly at Y = 0 and scale to collectible height (~0.24 m).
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
  void clamp;
  return { spec, parts, triCount, heightM: 0.24 };
}
