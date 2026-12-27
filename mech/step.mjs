// A solid -> a STEP file (AP214) with flat faces: what CAD programs and machine shops open.
// Round surfaces are many small flats. Triangles lying in one plane become one face with its
// holes, so a box is 6 faces. Units are millimetres.

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a) => { const n = Math.hypot(...a); return a.map((v) => v / n); };

/** Vertices (merged) and triangles of a Manifold. */
function meshOf(solid) {
  const mesh = solid.getMesh();
  const points = [], index = new Map(), tris = [];
  const vertex = (v) => {
    const o = v * mesh.numProp;
    const p = [0, 1, 2].map((k) => Math.round(mesh.vertProperties[o + k] * 1e5) / 1e5);
    const key = p.join();
    if (!index.has(key)) { index.set(key, points.length); points.push(p); }
    return index.get(key);
  };
  for (let t = 0; t < mesh.triVerts.length; t += 3) {
    const tri = [0, 1, 2].map((k) => vertex(mesh.triVerts[t + k]));
    if (new Set(tri).size === 3) tris.push(tri);
  }
  return { points, tris };
}

/** Faces: neighbouring triangles in one plane, each face as its normal and boundary loops. */
export function flatFaces(points, tris) {
  const normals = tris.map(([a, b, c]) => unit(cross(sub(points[b], points[a]), sub(points[c], points[a]))));
  const edges = new Map(); // "a b" -> triangle that walks from a to b
  tris.forEach((t, i) => { for (let k = 0; k < 3; k += 1) edges.set(`${t[k]} ${t[(k + 1) % 3]}`, i); });
  const group = new Int32Array(tris.length).fill(-1);
  const faces = [];
  for (let first = 0; first < tris.length; first += 1) {
    if (group[first] >= 0) continue;
    const id = faces.length, normal = normals[first], offset = dot(normal, points[tris[first][0]]);
    const members = [first];
    group[first] = id;
    for (let i = 0; i < members.length; i += 1) {
      const t = tris[members[i]];
      for (let k = 0; k < 3; k += 1) {
        const other = edges.get(`${t[(k + 1) % 3]} ${t[k]}`);
        if (other === undefined || group[other] >= 0) continue;
        if (dot(normals[other], normal) > 0.999999 && tris[other].every((v) => Math.abs(dot(normal, points[v]) - offset) < 1e-4)) {
          group[other] = id;
          members.push(other);
        }
      }
    }
    // The boundary: edges whose other side belongs to another face, chained into loops.
    const next = new Map();
    for (const i of members) {
      const t = tris[i];
      for (let k = 0; k < 3; k += 1) {
        const a = t[k], b = t[(k + 1) % 3];
        if (group[edges.get(`${b} ${a}`)] !== id) next.set(a, [...(next.get(a) ?? []), b]);
      }
    }
    const loops = [];
    while (next.size) {
      const start = next.keys().next().value;
      const loop = [];
      let at = start;
      do {
        loop.push(at);
        const to = next.get(at);
        const b = to.pop();
        if (!to.length) next.delete(at);
        at = b;
      } while (at !== start && next.has(at));
      loops.push(loop);
    }
    faces.push({ normal, loops });
  }
  return faces;
}

/** The area of a loop seen against the normal: above 0 for an outline, below 0 for a hole. */
function area(points, loop, normal) {
  let sum = [0, 0, 0];
  for (let i = 0; i < loop.length; i += 1) {
    const c = cross(points[loop[i]], points[loop[(i + 1) % loop.length]]);
    sum = sum.map((v, k) => v + c[k]);
  }
  return dot(sum, normal) / 2;
}

const real = (v) => { const s = String(Math.abs(v) < 1e-9 ? 0 : v); return s.includes(".") || s.includes("e") ? s.replace("e", ".E").replace(/^(-?\d+)\.(\d+)\.E/, "$1.$2E") : `${s}.`; };

/** The STEP text of a solid. `name` is shown as the part's name. */
export function toStep(solid, name = "part") {
  const { points, tris } = meshOf(solid);
  const lines = [];
  const add = (text) => { lines.push(`#${lines.length + 1}=${text};`); return `#${lines.length}`; };
  const triple = (v) => `(${v.map(real).join(",")})`;
  const label = name.replace(/['\\]/g, "_");
  const context = add("APPLICATION_CONTEXT('core data for automotive mechanical design processes')");
  add(`APPLICATION_PROTOCOL_DEFINITION('international standard','automotive_design',2000,${context})`);
  const productContext = add(`PRODUCT_CONTEXT('',${context},'mechanical')`);
  const product = add(`PRODUCT('${label}','${label}','',(${productContext}))`);
  const formation = add(`PRODUCT_DEFINITION_FORMATION('','',${product})`);
  const definition = add(`PRODUCT_DEFINITION('design','',${formation},${add(`PRODUCT_DEFINITION_CONTEXT('part definition',${context},'design')`)})`);
  const shape = add(`PRODUCT_DEFINITION_SHAPE('','',${definition})`);
  const length = add("(LENGTH_UNIT()NAMED_UNIT(*)SI_UNIT(.MILLI.,.METRE.))");
  const angle = add("(NAMED_UNIT(*)PLANE_ANGLE_UNIT()SI_UNIT($,.RADIAN.))");
  const solidAngle = add("(NAMED_UNIT(*)SI_UNIT($,.STERADIAN.)SOLID_ANGLE_UNIT())");
  const uncertainty = add(`UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.E-4),${length},'distance_accuracy_value','')`);
  const space = add(`(GEOMETRIC_REPRESENTATION_CONTEXT(3)GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT((${uncertainty}))GLOBAL_UNIT_ASSIGNED_CONTEXT((${length},${angle},${solidAngle}))REPRESENTATION_CONTEXT('',''))`);
  const vertex = points.map((p) => add(`CARTESIAN_POINT('',${triple(p)})`));
  const direction = (v) => add(`DIRECTION('',${triple(v)})`);
  const faces = flatFaces(points, tris).map(({ normal, loops }) => {
    const sized = loops.map((loop) => [area(points, loop, normal), loop]).sort((a, b) => b[0] - a[0]);
    const bounds = sized.map(([, loop], i) => {
      const poly = add(`POLY_LOOP('',(${loop.map((v) => vertex[v]).join(",")}))`);
      return add(`${i === 0 ? "FACE_OUTER_BOUND" : "FACE_BOUND"}('',${poly},.T.)`);
    });
    const outline = sized[0][1];
    const origin = add(`AXIS2_PLACEMENT_3D('',${vertex[outline[0]]},${direction(normal)},${direction(unit(sub(points[outline[1]], points[outline[0]])))})`);
    return add(`FACE_SURFACE('',(${bounds.join(",")}),${add(`PLANE('',${origin})`)},.T.)`);
  });
  const shell = add(`CLOSED_SHELL('',(${faces.join(",")}))`);
  const brep = add(`FACETED_BREP('${label}',${shell})`);
  const world = add(`AXIS2_PLACEMENT_3D('',${add("CARTESIAN_POINT('',(0.,0.,0.))")},${direction([0, 0, 1])},${direction([1, 0, 0])})`);
  const representation = add(`FACETED_BREP_SHAPE_REPRESENTATION('${label}',(${world},${brep}),${space})`);
  add(`SHAPE_DEFINITION_REPRESENTATION(${shape},${representation})`);
  return [
    "ISO-10303-21;", "HEADER;", "FILE_DESCRIPTION(('faceted part'),'2;1');",
    `FILE_NAME('${label}.step','',(''),(''),'','','');`, "FILE_SCHEMA(('AUTOMOTIVE_DESIGN { 1 0 10303 214 1 1 1 1 }'));", "ENDSEC;",
    "DATA;", ...lines, "ENDSEC;", "END-ISO-10303-21;", "",
  ].join("\n");
}
