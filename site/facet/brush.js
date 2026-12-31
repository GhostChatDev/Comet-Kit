// Our look on the low-poly people: light in two tones, brush strokes that stick to the body, and a dark line drawn
// round it by hand. The same recipe as painted/painted.gdshader and line.gdshader in Godot.
import * as THREE from "../vendor/three/three.bundle.min.js";

const BONES = "#include <common>\n#include <skinning_pars_vertex>\n";
const MOVED = "#include <skinbase_vertex>\n#include <skinnormal_vertex>\n#include <begin_vertex>\n#include <skinning_vertex>\n";

const PAINT_VERTEX = `${BONES}
varying vec3 rest; varying vec3 restNormal; varying vec3 faced;
void main() {
  rest = position; restNormal = normal;
  vec3 objectNormal = normal;
  ${MOVED}
  faced = normalize(normalMatrix * objectNormal);
  #include <project_vertex>
}`;

const PAINT_FRAGMENT = `
uniform vec3 plain; uniform vec3 own; uniform vec3 sun; uniform float brush;
varying vec3 rest; varying vec3 restNormal; varying vec3 faced;
float hash(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
// One layer of strokes: x a value of the stroke, y how far from its rim, z its bristles.
vec3 layer(vec2 p, float size, float seed) {
  vec2 cell = p * size * vec2(1.0, 0.30); vec3 best = vec3(0.0, -1.0, 0.0); float top = -1.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 id = floor(cell) + vec2(float(i), float(j));
    float a = hash(id + seed), b = hash(id + seed + 17.3), c = hash(id + seed + 41.7);
    vec2 d = cell - id - vec2(0.5) - vec2(a - 0.5, b - 0.5) * 0.8;
    d /= vec2(1.0, 0.30);
    float lean = (c - 0.5) * 0.9;
    d = vec2(cos(lean) * d.x - sin(lean) * d.y, sin(lean) * d.x + cos(lean) * d.y);
    float hair = hash(vec2(floor(d.x * 9.0), a * 91.0));
    float rim = min(0.78 - abs(d.x), 2.15 + 0.7 * hair - abs(d.y));
    if (rim > 0.0 && c > top) { top = c; best = vec3(a * 2.0 - 1.0, rim, hair); }
  }
  return best;
}
vec3 strokes(vec3 p, vec3 n, float size, float seed) {
  vec3 w = abs(n);
  if (w.x > w.y && w.x > w.z) return layer(p.zy, size, seed);
  if (w.y > w.z) return layer(p.xz, size, seed + 5.0);
  return layer(p.xy, size, seed + 9.0);
}
void main() {
  vec3 wide = strokes(rest, restNormal, 24.0, 0.0), thin = strokes(rest + 0.37, restNormal, 55.0, 3.0);
  float dab = (wide.x * 0.72 + thin.x * 0.28) * brush;
  float value = 1.0 + brush * (0.085 * (wide.x * 0.72 + thin.x * 0.28) + 0.05 * (wide.z - 0.5) + 0.04 * (thin.z - 0.5));
  vec3 colour = plain * value * vec3(1.0 + 0.04 * thin.x * brush, 1.0, 1.0 - 0.05 * thin.x * brush);
  float lit = dot(normalize(faced), sun) * 0.5 + 0.5;
  float on = smoothstep(-0.012, 0.012, lit - 0.66 - dab * 0.095), high = smoothstep(-0.012, 0.012, lit - 0.9 - dab * 0.08);
  gl_FragColor = vec4(colour * (mix(vec3(0.46, 0.49, 0.72), vec3(1.06, 1.0, 0.9), on) + high * 0.12) + own, 1.0);
  #include <colorspace_fragment>
}`;

const LINE_VERTEX = `${BONES}
attribute vec3 round;
uniform float wide;
void main() {
  vec3 objectNormal = round;
  ${MOVED}
  vec4 seen = modelViewMatrix * vec4(transformed, 1.0);
  vec3 p = position * 9.0;
  float hand = 0.72 + 0.5 * sin(p.x * 1.7 + p.y * 2.3) * sin(p.y * 1.1 - p.z * 2.9 + 1.0);
  seen.xyz += normalize(normalMatrix * objectNormal) * wide * hand;
  gl_Position = projectionMatrix * seen;
}`;

const LINE_FRAGMENT = `
void main() {
  gl_FragColor = vec4(0.016, 0.006, 0.009, 1.0);
  #include <colorspace_fragment>
}`;

const SUN = new THREE.Vector3(-0.45, 0.62, 0.64).normalize();

/** The paint of one colour. `glow`: what it gives off by itself, in linear light. */
export function paint([r, g, b], glow, brush = 1) {
  const plain = new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
  return new THREE.ShaderMaterial({ vertexShader: PAINT_VERTEX, fragmentShader: PAINT_FRAGMENT, uniforms: { plain: { value: plain }, own: { value: new THREE.Color(...(glow || [0, 0, 0])) }, sun: { value: SUN }, brush: { value: brush } } });
}
export const ink = (wide = 0.0042) => new THREE.ShaderMaterial({ vertexShader: LINE_VERTEX, fragmentShader: LINE_FRAGMENT, uniforms: { wide: { value: wide } }, side: THREE.BackSide });

/** For the line: one way out for every place, however many planes meet there. */
export function rounded(meshes) {
  const at = new Map(), key = (p, i) => `${Math.round(p[i] * 2000)},${Math.round(p[i + 1] * 2000)},${Math.round(p[i + 2] * 2000)}`;
  for (const m of meshes) for (let i = 0; i < m.positions.length; i += 3) { const k = key(m.positions, i), n = at.get(k) || [0, 0, 0]; for (let j = 0; j < 3; j += 1) n[j] += m.normals[i + j]; at.set(k, n); }
  return meshes.map((m) => {
    const out = new Float32Array(m.positions.length);
    for (let i = 0; i < out.length; i += 3) { const n = at.get(key(m.positions, i)), l = Math.hypot(...n); out.set(l > 1e-6 ? n.map((v) => v / l) : [m.normals[i], m.normals[i + 1], m.normals[i + 2]], i); }
    return out;
  });
}
