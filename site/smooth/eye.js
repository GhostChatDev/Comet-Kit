// One drawn eye: a round ball with its own picture made by formula. The middle of the picture
// is the point of the ball that looks at the gaze; the picture runs out from there by angle.
const { PI, cos, sin, acos, atan2, sqrt, max, min, abs } = Math;
const smooth = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const REACH = 1.5; // The angle from the middle at which the picture's rim is met.
export const IRIS = 0.62;
// The rings of the ball, as angles from the point that looks: closer where the skin crosses it.
const RINGS = [0.3, 0.6, 0.88, 1.1, 1.3, 1.5, 1.8, 2.4];

/** A number from 0 to 1 that wanders round the iris, the same each time. */
const ray = (a, n) => {
  const at = ((a / (2 * PI)) * n + n) % n, i = Math.floor(at), t = at - i;
  const roll = (k) => { const v = sin((k % n) * 127.1) * 43758.5453; return v - Math.floor(v); };
  return roll(i) + (roll(i + 1) - roll(i)) * t * t * (3 - 2 * t);
};

/** The linear colour toward [x, y, z], where z is the way the eye looks and y is up. */
export function eyeColour({ iris, pupil = "round", size = IRIS, white = [0.86, 0.83, 0.79], shadow }, x, y, z) {
  const theta = acos(max(-1, min(1, z))), round = atan2(y, x), edge = 0.012;
  const rho = theta / size, u = rho * cos(round), v = rho * sin(round);
  // The white, warmer toward its rim.
  let c = mix(white, [white[0] * 0.78, white[1] * 0.7, white[2] * 0.68], smooth(0.95, 1.45, theta));
  // The iris: deep above, bright and warm below, fine rays, a dark rim.
  const low = smooth(0.45, -0.75, v);
  let tone = mix(iris.map((k) => k * 0.38), iris.map((k, i) => min(1, k * 2.4 + [0.16, 0.13, 0.02][i])), low);
  const fine = ray(round, 46) * 0.65 + ray(round, 17) * 0.35;
  tone = tone.map((k) => k * (1 + (fine - 0.5) * 0.6 * smooth(0.5, 0.8, rho)));
  tone = mix(tone, iris.map((k) => k * 0.1), smooth(0.82, 0.95, rho));
  c = mix(c, tone, smooth(1 + edge * 2, 1 - edge * 2, rho));
  const dark = pupil === "slit" ? sqrt((u / 0.22) ** 2 + (v / 0.76) ** 2) : rho / 0.57;
  c = mix(c, [0.003, 0.002, 0.002], smooth(1.07, 0.93, dark));
  // The shade of the upper lid, over white and iris alike.
  const under = shadow ? shadow(x, y, z) : smooth(0.12, 0.8, y);
  c = mix(c, [c[0] * 0.3, c[1] * 0.28, c[2] * 0.36], under);
  // A large soft light at the top and a small one below, on the same side in both eyes.
  const spot = (a, b, r) => smooth(r + 0.06, r - 0.04, sqrt((u - a) ** 2 + (v - b) ** 2));
  c = mix(c, [1, 1, 1], spot(-0.34, 0.36, 0.25) * 0.97);
  return mix(c, [1, 1, 1], spot(0.34, -0.42, 0.11) * 0.85);
}

const SRGB = (v) => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));

/** The picture, rgb, `side` texels square. */
export function eyePicture(style, side = 256) {
  const rgb = new Uint8Array(side * side * 3);
  for (let j = 0; j < side; j += 1) {
    for (let i = 0; i < side; i += 1) {
      const u = ((i + 0.5) / side - 0.5) / 0.49, v = (0.5 - (j + 0.5) / side) / 0.49;
      const theta = min(1, sqrt(u * u + v * v)) * REACH, round = atan2(v, u);
      const c = eyeColour(style, sin(theta) * cos(round), sin(theta) * sin(round), cos(theta));
      rgb.set(c.map((k) => SRGB(max(0, min(1, k)))), (j * side + i) * 3);
    }
  }
  return rgb;
}

/** Every eye's picture in one square: a grid of cells, one for each ball in turn. */
export function eyeAtlas(styles) {
  const across = Math.ceil(sqrt(styles.length)), side = min(256, Math.floor(1024 / across)), size = across * side;
  const rgb = new Uint8Array(size * size * 3);
  styles.forEach((style, k) => {
    const one = eyePicture(style, side), left = (k % across) * side, top = Math.floor(k / across) * side;
    for (let j = 0; j < side; j += 1) rgb.set(one.subarray(j * side * 3, (j + 1) * side * 3), ((top + j) * size + left) * 3);
  });
  return { rgb, size };
}

const AROUND = 28; // With the rings, under 450 triangles.
const unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** A ball of radius r at `at` whose picture faces `gaze`. */
export function eyeBall({ at, r, gaze, style }) {
  const forward = unit(gaze.map((v, i) => v - at[i]));
  const right = unit(cross([0, 1, 0], forward)), up = cross(forward, right);
  const positions = [], normals = [], colours = [], uv = [], indices = [];
  const put = (theta, round) => {
    const local = [sin(theta) * cos(round), sin(theta) * sin(round), cos(theta)];
    const n = [0, 1, 2].map((i) => right[i] * local[0] + up[i] * local[1] + forward[i] * local[2]);
    positions.push(...n.map((v, i) => at[i] + v * r));
    normals.push(...n);
    colours.push(...eyeColour(style, ...local));
    const rho = min(1, theta / REACH) * 0.49;
    uv.push(0.5 + rho * cos(round), 0.5 - rho * sin(round));
  };
  put(0, 0);
  for (const theta of RINGS) for (let i = 0; i < AROUND; i += 1) put(theta, (2 * PI * i) / AROUND);
  put(PI, 0);
  const last = positions.length / 3 - 1, at2 = (j, i) => 1 + (j - 1) * AROUND + (i % AROUND);
  for (let i = 0; i < AROUND; i += 1) {
    indices.push(0, at2(1, i), at2(1, i + 1));
    for (let j = 1; j < RINGS.length; j += 1) indices.push(at2(j, i), at2(j + 1, i), at2(j + 1, i + 1), at2(j, i), at2(j + 1, i + 1), at2(j, i + 1));
    indices.push(at2(RINGS.length, i + 1), at2(RINGS.length, i), last);
  }
  return { positions, normals, colours, uv, indices };
}
