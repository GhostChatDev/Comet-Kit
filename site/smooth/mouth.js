// A mouth is drawn, never cut: a sharp picture by formula on a soft dent of the head. It is seen
// from the front, in its own measure: u from -1 to 1 along its width, v upward in half widths.
import { makeField } from "./field.js";

const { max, min, abs, sqrt, sin, PI, hypot } = Math;
const smooth = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const linear = (hex) => [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });

export const MOODS = ["calm", "smile", "big smile", "sad", "angry", "surprised", "sleepy"];

/** The top line of a mouth of this mood, and for an open one how far down it goes. */
function formOf({ mood = "smile", shape, w, h }) {
  const deep = (h ?? w * 0.7) / w, open = (much) => (u) => deep * much * sqrt(max(0, 1 - u * u));
  if (shape === "cat") {
    const lift = { calm: 0.02, smile: 0.12, "big smile": 0.16, sad: -0.2, angry: -0.12, surprised: 0, sleepy: 0 }[mood];
    const top = (u) => lift * u * u - 0.24 * sin(PI * min(1, abs(u))) * (1 - 0.25 * abs(u));
    const gap = { "big smile": 1, surprised: 0.8, angry: 0.7 }[mood];
    const down = gap && ((u) => (abs(u) < 0.55 ? deep * gap * sqrt(1 - (u / 0.55) ** 2) : 0));
    return { top, down, stem: true };
  }
  if (mood === "calm") return { top: (u) => 0.1 * u * u - 0.03 };
  if (mood === "smile") return { top: (u) => 0.36 * u * u - 0.12 };
  if (mood === "sad") return { top: (u) => 0.12 - 0.38 * u * u };
  if (mood === "big smile") return { top: (u) => 0.3 * u * u - 0.08, down: open(1) };
  if (mood === "angry") return { top: (u) => 0.08 - 0.22 * u * u, down: (u) => deep * 0.7 * sqrt(max(0, 1 - u ** 4)) };
  const [wide, tall] = mood === "surprised" ? [0.5, 0.8] : [0.3, 0.3];
  const half = (u) => (deep * tall * sqrt(max(0, 1 - (u / wide) ** 2))) / 2;
  return { top: (u) => half(u) - (deep * tall) / 2, down: (u) => 2 * half(u), wide };
}

/**
 * (x, y, z, rgb, texel) paints the mouth over the skin's colour. `colour(name)` gives a linear
 * colour; `texel` is how wide one point of the picture is, for edges that are sharp, not jagged.
 */
export function drawMouth(mouth, colour) {
  const { at, w, teeth = 0, fangs = false, weight = 1 } = mouth;
  const { top, down, stem, wide = 1 } = formOf(mouth);
  const dark = colour(mouth.inside ?? "#4a0b12"), tongue = colour(mouth.tongue ?? "#e56a75"), white = colour("#fbf6ea");
  const gum = colour("#b4475a"), lip = mouth.lip === undefined ? null : colour(mouth.lip);
  const depth = down ? down(0) : 0;
  const mix = (rgb, to, share) => { for (let k = 0; k < 3; k += 1) rgb[k] += (to[k] - rgb[k]) * share; };
  return (x, y, z, rgb, texel = w / 60) => {
    const u = (x - at[0]) / w, v = (y - at[1]) / w;
    if (abs(u) > 1.3 || v > 0.9 || v < -2 || z < at[2] - w * 1.3) return rgb;
    const soft = (texel / w) * 0.8;
    const cover = (d) => smooth(soft, -soft, d);
    const held = max(-1, min(1, u)), high = top(held);
    const slant = (top(min(1, held + 0.02)) - top(max(-1, held - 0.02))) / 0.04;
    const past = max(0, abs(u) - 1);
    // The line of the mouth, thin at the corners.
    const pen = 0.055 * weight * (0.45 + 0.55 * max(0, 1 - u * u));
    const onLine = hypot((v - high) / sqrt(1 + slant * slant), past) - pen;
    const skin = [rgb[0], rgb[1], rgb[2]];
    const shade = lip || skin.map((c, k) => c * [0.6, 0.45, 0.45][k]);
    let opening = 1e9;
    const room = down ? down(held) : 0;
    if (down && room > 0.004) {
      const bend = (down(min(wide, held + 0.02)) - down(max(-wide, held - 0.02))) / 0.04;
      const under = high - room;
      opening = max(v - high, (under - v) / sqrt(1 + min(9, (slant - bend) ** 2)), abs(u) - wide);
    }
    // A thin lip shade round it, soft outward.
    const rim = min(opening, onLine);
    mix(rgb, shade, smooth(0.13, 0, rim) * (down ? 0.55 : 0.3) * (v < high ? 1 : 0.6));
    if (opening < soft) {
      const inside = dark.map((c) => c * (0.55 + 0.75 * smooth(0, -depth, v - high)));
      // The tongue lies at the bottom, lighter along its middle.
      const bed = high - room, round = hypot(u / (0.68 * wide), (v - bed - depth * 0.12) / (depth * 0.5));
      mix(inside, tongue.map((c) => min(1, c * (1.05 + 0.7 * smooth(0.85, 0, round)))), smooth(1 + soft * 3, 1 - soft * 3, round));
      const gap = (from) => from - v;
      if (teeth) {
        const long = min(0.19, depth * 0.28) * (1 - 0.35 * u * u);
        const row = (from, way) => {
          const d = gap(from) * way;
          const tooth = white.map((c) => c * (0.72 + 0.28 * smooth(0, 0.05, d)));
          mix(tooth, shade, smooth(0.02, 0.004, abs(((u * 4.5 + 0.5) % 1 + 1) % 1 - 0.5) * -1 + 0.5) * 0.45);
          mix(inside, tooth, cover(d - long));
          mix(inside, gum, cover(d - 0.035));
        };
        row(high, 1);
        if (teeth > 1) row(bed, -1);
      }
      if (fangs) {
        const long = max(0.16, depth * 0.46), from = top(0.58) - 0.02;
        const down2 = (from - v) / long;
        const fang = max((abs(abs(u) - 0.55) - 0.12 * (1 - max(0, down2))) * 0.9, down2 > 1 ? 0.1 : -0.02);
        const tooth = white.map((c) => c * (1 - 0.25 * smooth(0.03, 0.1, abs(u) - 0.55)));
        mix(inside, tooth, cover(fang));
        mix(inside, gum, cover(max(abs(v - high + 0.012) - 0.028, abs(abs(u) - 0.55) - 0.17)));
      }
      mix(rgb, inside, cover(opening));
      mix(rgb, shade.map((c) => c * 0.55), cover(abs(opening) - 0.016 * weight) * 0.9);
    } else if (abs(u) <= wide + pen) {
      mix(rgb, lip ? lip.map((c) => c * 0.5) : skin.map((c, k) => c * [0.16, 0.1, 0.1][k]), cover(onLine));
    }
    // A cat's lip goes up to its nose.
    if (stem) mix(rgb, lip || skin.map((c) => c * 0.13), cover(hypot(u, v - max(0, min(0.52, v))) - 0.038 * weight));
    return rgb;
  };
}

/** How far out along z the skin is at (x, y), coming from the front. */
function front(distance, x, y, from) {
  let z = from + 0.4;
  for (let i = 0; i < 200 && z > from - 0.5; i += 1) {
    const d = distance(x, y, z);
    if (d < 1e-4) return z;
    z -= max(d * 0.8, 0.001);
  }
  return from;
}

/** The soft hollows under the mouths: cuts that only graze the skin, so nothing is opened. */
export function mouthDents(recipe) {
  return (recipe.mouths || []).flatMap((mouth, n) => {
    const { mesh, at, w, bone } = mouth, { top, down, wide = 1 } = formOf(mouth);
    const skin = makeField(recipe).mesh(mesh).distance;
    const room = down ? down(0) * w : 0;
    // A cat's shut line sits on a muzzle that already has its own round forms: a dent only breaks them.
    if (!room && mouth.shape === "cat") return [];
    const thin = room ? room * 0.3 : 0.006;
    const points = [-0.8, -0.45, 0, 0.45, 0.8].map((u) => {
      const x = at[0] + u * w * wide, y = at[1] + (top(u * wide) - (down ? down(u * wide) / 2 : 0)) * w;
      return [x, y, front(skin, x, y, at[2]) + thin];
    });
    const soft = room ? min(0.14, room * 0.9) : 0.022;
    return [{
      id: `mouth ${n} dent`, mesh, shape: "curve", points, r: [thin * 0.3, thin * 0.8, thin, thin * 0.8, thin * 0.3],
      cut: true, blend: soft, ...(bone === undefined ? {} : { bone }),
    }];
  });
}
