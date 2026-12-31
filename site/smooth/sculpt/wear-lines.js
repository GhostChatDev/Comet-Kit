// The sewn lines of the outfit as height and shade: seams, stitch rows, pockets, the flap, the welt
// pockets, belt loops, laces. Every function gives { h: metres, tone: factor on the colour }.
const { abs, max, min, exp, hypot, floor, sin, cos, PI } = Math;
const mm = (v) => v / 1000;
const clamp = (v) => min(1, max(0, v));

/** A pen that gathers relief and shade at one place. `s` is the person's size. */
export function pen(s) {
  let h = 0, tone = 1;
  return {
    /** A sewn seam: a narrow valley with the cloth swelling a little on both sides. d: distance to it. */
    seam(d, deep = 1) {
      const u = d / mm(1.3 * s);
      if (abs(u) > 8) return;
      h += mm(0.75) * s * deep * (0.7 * exp(-((abs(u) - 2.6) ** 2) / 3) - 1.5 * exp(-u * u));
      tone *= 1 - 0.34 * deep * exp(-u * u) + 0.07 * deep * exp(-((abs(u) - 2.8) ** 2) / 2);
    },
    /** A row of stitches at distance d from the line, `along` it in metres. */
    stitch(d, along, light = 1) {
      if (abs(d) > mm(3) * s) return;
      const pitch = mm(5.2) * s, k = along / pitch - floor(along / pitch), on = clamp((0.36 - abs(k - 0.5)) * 9);
      const u = d / (mm(0.75) * s), thread = exp(-u * u);
      h += mm(0.32) * s * thread * (on * 1.7 - 0.8);
      tone *= 1 + light * 0.2 * thread * on - 0.13 * thread * (1 - on);
    },
    /** A patch laid on top: d under 0 inside. Its edge is rounded and throws a small dark line. */
    patch(d, thick = 1.6) {
      const e = clamp(-d / mm(2.2 * s)), up = e * e * (3 - 2 * e);
      h += mm(thick) * s * up;
      tone *= 1 - 0.3 * exp(-(((d - mm(1.1) * s) / (mm(1.4) * s)) ** 2)) + 0.09 * exp(-(((d + mm(2.4) * s) / (mm(1.4) * s)) ** 2));
    },
    raise(v) { h += v; }, shade(v) { tone *= v; },
    done: () => ({ h, tone }),
  };
}

const box = (x, y, w, h, r) => { const a = abs(x) - w + r, b = abs(y) - h + r; return hypot(max(a, 0), max(b, 0)) + min(max(a, b), 0) - r; };
/** Distance to a line piece, and how far along it. */
export const line = (x, y, a, b) => {
  const ux = b[0] - a[0], uy = b[1] - a[1], l = hypot(ux, uy), px = x - a[0], py = y - a[1], t = min(l, max(0, (px * ux + py * uy) / l));
  return { d: hypot(px - (ux / l) * t, py - (uy / l) * t), along: t, across: (px * uy - py * ux) / l, long: l };
};

/** The jacket's body. x is not mirrored: the breast pocket is on the wearer's left. */
export function jacketLines(x, y, z, m) {
  const { y: Y, s, w, man } = m, p = pen(s), front = z > -0.008, up = y - Y.hem, band = 0.041 * s, X = abs(x);
  // The hem's band, sewn on and stitched at both edges.
  p.seam(up - band);
  p.stitch(up - band - mm(4) * s, x + z);
  p.stitch(up - mm(4.5) * s, x + z);
  const wide = man ? w.chest : w.chest * 1.02;
  if (front) {
    // The closing edge lies over the other side, with its own stitch row and a second one beside it.
    const top = Y.shoulder + 0.03 * s, on = clamp((top - y) / 0.01), lap = clamp(0.5 + x / mm(1.6 * s));
    p.raise(on * mm(1.5) * s * lap * clamp((0.05 * s - x) / (0.02 * s)));
    p.shade(1 - 0.36 * on * exp(-(((x + mm(0.9) * s) / (mm(1.3) * s)) ** 2)) + 0.1 * on * exp(-(((x - mm(2.4) * s) / (mm(1.5) * s)) ** 2)));
    p.stitch(x - 0.036 * s * (1 + 0.2 * man), y);
    // The breast pocket: a bag with cut corners under a pointed flap.
    const pw = wide * 0.27, ph = pw * 1.3, cx = wide * 0.56, cy = Y.chest - 0.02 * s, qx = x - cx, qy = y - cy;
    if (abs(qx) < pw * 1.3 && abs(qy) < ph * 1.4) {
      const cut = (abs(qx) + -qy * 1.0 - (pw + ph) * 0.86) * 0.7, bag = max(box(qx, qy, pw, ph, mm(3)), cut);
      p.patch(bag, 1.3);
      p.stitch(bag + mm(4.5) * s, qx + qy);
      const flapLow = ph - ph * 0.42 - ph * 0.17 * (1 - abs(qx) / pw), flap = max(abs(qx) - pw * 1.05, qy - ph * 1.08, flapLow - qy);
      p.patch(flap, 2.2);
      p.stitch(flap + mm(4.5) * s, qx + qy);
    }
    // Slanted welt pockets, higher toward the middle.
    const at = Y.hem + band + 0.028 * s, tall = 0.088 * s * (1 + 0.15 * man);
    const l = line(X, y, [wide * 0.8, at], [wide * 0.8 - tall * 0.66, at + tall]);
    if (l.d < 0.03 * s) {
      const welt = max(abs(l.across) - 0.0075 * s, abs(l.along - l.long / 2) - l.long / 2, l.d - 0.0075 * s);
      p.patch(welt, 1.5);
      p.seam(l.across + 0.0005 * s, l.d < 0.003 ? 0.9 : 0);
      p.stitch(welt - mm(3) * s, l.along);
    }
  } else {
    // The back: a yoke seam across the shoulder blades and two long seams under it.
    const yoke = y - (Y.armpit + 0.42 * (Y.shoulder - Y.armpit)) - 0.012 * s * (X / wide) ** 2;
    p.seam(yoke);
    p.stitch(yoke + mm(4) * s, x);
    if (yoke < 0 && up > band) { const d = X - wide * (0.6 + 0.12 * clamp(up / (Y.armpit - Y.hem))); p.seam(d, 0.8); p.stitch(d + mm(4) * s, y); }
  }
  return p.done();
}

/** The sleeve: `a` is how far down the arm in metres from the shoulder, place = { t, th }. */
export function sleeveLines({ t, th }, a, r, m, len) {
  const { s } = m, p = pen(s), cuff = (t - 1.692) * len.fore;
  p.seam(cuff);
  p.stitch(cuff - mm(4) * s, th * r);
  p.stitch((1.915 - t) * len.fore - mm(4.5) * s, th * r);
  // One long seam down the back of the sleeve; the cuff opens there with a button.
  let back = th - 2.5; if (back < -PI) back += 2 * PI;
  if (cuff < 0) { p.seam(back * r, 0.85); p.stitch(back * r + mm(4) * s, a); } else {
    p.seam(back * r, 0.9);
    const d = hypot((back - 0.32) * r, (t - 1.81) * len.fore) - mm(5.5) * s;
    p.patch(d, 1.8);
    if (d < 0) p.shade(0.62);
  }
  return p.done();
}

/** One trouser leg, or the seat over it (then t is under 0). x is signed. */
export function trouserLines({ t, th }, X, x, y, z, r, m, len) {
  const { s, y: Y } = m, p = pen(s), low = (1.872 - t) * len.shin;
  if (t > 1) p.stitch(low - 0.016 * s, th * r);
  const side = (abs(th) - PI / 2) * r;
  if (x * th > 0 || abs(th) > 0) { p.seam(side, 0.9); p.stitch(side - mm(4) * s, y); }
  if (y > Y.crotch - 0.02) {
    if (z > 0) {
      // The fly and its curved stitch row; the slanted front pockets.
      if (y > Y.crotch + 0.012) p.seam(x, 0.9);
      const fly = hypot(max(0, x - 0), max(0, Y.crotch + 0.06 * s - y)) - 0.03 * s;
      if (x > 0) p.stitch(y > Y.crotch + 0.06 * s ? x - 0.03 * s : fly, y);
      const k = line(X, y, [m.w.hip * 0.98, Y.hem - 0.075 * s], [m.w.hip * 0.62, Y.hem + 0.02 * s]);
      if (y < Y.hem) { p.seam(k.d, 0.9); p.stitch(k.across - mm(4) * s, k.along); }
    } else {
      p.seam(x, 0.9);
      const pw = m.w.hip * 0.3, d = max(box(X - m.w.hip * 0.5, y - (Y.hem - 0.062 * s), pw, 0.05 * s, mm(4)), (abs(X - m.w.hip * 0.5) * 0.35 - (y - (Y.hem - 0.112 * s))) * 0.94 - pw * 0.35 + 0.0 * s);
      p.patch(d, 1.2);
      p.stitch(d + mm(4) * s, X + y);
    }
  }
  return p.done();
}

/** The boot. u runs from the heel (0) to the toe (1); v is the height over the ground; x from its middle. */
export function bootLines(u, v, x, X, z, m) {
  const { s, foot } = m, p = pen(s), top = 0.03 * s;
  if (v < top * 1.02) {
    // The sole: a groove under the upper, and cut treads.
    p.seam(v - top * 0.72, 0.9);
    const k = (z + X * 0.4) / (0.019 * s) - floor((z + X * 0.4) / (0.019 * s));
    if (v < top * 0.42) { const cut = clamp((0.17 - abs(k - 0.5)) * 14); p.raise(-mm(3.2) * s * cut); p.shade(1 - 0.5 * cut); }
    return p.done();
  }
  p.seam(v - top - mm(1.5) * s, 0.8);
  p.stitch(v - top - mm(5) * s, z + X);
  // The toe piece, sewn over the front.
  const toe = (u - 0.66 + 0.16 * (x / foot.wide) ** 2) * foot.long;
  p.seam(toe, 0.9);
  p.stitch(toe - mm(3.5) * s, x * 1.3);
  // The tongue's opening with four rows of laces over it.
  const half = foot.wide * (0.3 + 0.25 * clamp((v - 0.05 * s) / (0.07 * s))), open = max(abs(x) - half, 0.3 - u, u - 0.62);
  if (v > 0.05 * s && open < 0.01) {
    p.seam(open, 0.8);
    for (let i = 0; i < 4; i += 1) {
      const d = hypot(1, 0.3) * abs((u - 0.33 - 0.075 * i) * foot.long + (i % 2 ? 0.28 : -0.28) * x) - mm(2.6) * s;
      if (abs(x) < half * 1.25) { p.patch(d, 2.4); if (d < 0) p.shade(0.62); }
      const eye = hypot(abs(x) - half * 1.32, (u - 0.33 - 0.075 * i) * foot.long) - mm(2.6) * s;
      if (eye < mm(1)) { p.raise(-mm(0.8) * s); p.shade(0.45); }
    }
  }
  return p.done();
}
