// Hats and crowns. A hat is fitted to the head it is given: its width is measured where it sits.
const { sin, cos, PI, min, max } = Math;

/** Where the brim lies and how wide the head is there. `most` keeps it clear of ears and horns,
    and `eye` keeps the brim above the eyes: a hat never cuts across them. */
function seat(b, head, most, eye) {
  const [, cy, cz] = head.at;
  const tight = most !== undefined && most < head.rx * 0.75;
  const floor = eye ? eye.y + eye.r * 0.95 + 0.045 : -9;
  let y = Math.max(floor, cy + head.ry * (tight ? 0.84 : 0.56));
  // Hair counts too: the hat goes round whatever is widest there.
  const meshes = ["body", "mane", "dome"].filter((m) => b.recipe.parts.some((p) => p.mesh === m));
  const top = Math.max(cy, ...meshes.map((m) => b.hit([0, 4, cz], [0, -1, 0], m)?.[1] ?? cy));
  const wide = [[1, 0, 0], [0, 0, -1], [0, 0, 1], [0.7, 0, -0.7]].map((d) => Math.max(head.rx * 0.6, ...meshes.map((m) => {
    const p = b.hit([0, Math.min(y, top - 0.06), cz], d, m);
    return p ? Math.hypot(p[0], p[2] - cz) : 0;
  })));
  const r = min(wide.reduce((s, v) => s + v, 0) / 4 + 0.015, most ?? 9);
  if (tight) y = Math.max(floor, top - r * 0.22);
  // A small hat between the ears still has some height, or it looks like a plate.
  return { y, z: cz, r, high: max(0.1, r * 0.72, top - y + 0.03) };
}

const loop = (y, z, r, many = 12) => [...Array(many).keys()].map((i) => [sin((i / many) * 2 * PI) * r, y, z + cos((i / many) * 2 * PI) * r]);
const soft = (b) => b.mesh("hat", { look: "soft", fine: 1.5 });
const on = (more) => ({ mesh: "hat", bone: "head", ...more });

/** A dome over the top of the head. */
function dome(b, s, up = 1.06, colour = "hat") {
  b.ball("dome", [0, s.y, s.z], [s.r, s.high * up + 0.015, s.r], colour, on());
}
function brim(b, s, out, thick = 0.045, lift = 0) {
  b.ball("brim", [0, s.y + lift, s.z], [s.r + out, thick, s.r + out], "hat", on({ blend: 0.02 }));
}
function band(b, s, colour, r = 0.035, up = 0.05) {
  b.mesh("hat band", { swept: true });
  const points = loop(s.y + up, s.z, s.r * 0.98 + 0.008, 12);
  b.curve("hat band", points, points.map(() => r), colour, { mesh: "hat band", loop: true, flat: 0.55, bone: "head" });
}

const HATS = {
  wizard(b, s) {
    soft(b);
    brim(b, s, s.r * 0.42);
    const h = max(0.6, s.r * 1.55);
    b.curve("point", [[0, s.y, s.z], [0, s.y + h * 0.45, s.z - 0.02], [0, s.y + h * 0.8, s.z - 0.1], [0.04, s.y + h * 0.9, s.z - 0.28]],
      [s.r * 0.94, s.r * 0.5, s.r * 0.22, 0.02], "hat", on({ blend: 0.05 }));
    band(b, s, "gold", 0.045, 0.07);
    b.mesh("star", { look: "metal", swept: true });
    const y = s.y + h * 0.35, z = b.front(0, y, s.z + s.r * 0.5, "hat") + 0.008;
    const points = [...Array(10).keys()].map((i) => {
      const a = (i / 10) * 2 * PI, r = (i % 2 ? 0.045 : 0.11) * max(0.8, s.r * 2);
      return [sin(a) * r, y + cos(a) * r, z];
    });
    b.part("star", "sheet", { points, thick: 0.035 }, "gold", { mesh: "star", bone: "head" });
  },
  top(b, s) {
    soft(b);
    brim(b, s, s.r * 0.35);
    // A flat-topped drum of twelve sides: six flat bars crossed through its middle.
    const R = s.r * 0.72;
    for (let n = 0; n < 6; n += 1) {
      b.part("crown of hat", "box", { at: [0, s.y + s.r * 0.8, s.z], size: [R * 0.966, s.r * 0.78, R * 0.259], round: R * 0.08, turn: [0, n * 30, 0] }, "hat", on({ blend: 0.012 }));
    }
    dome(b, s, 0.9);
    band(b, s, "gold", 0.045, 0.08);
  },
  straw(b, s) {
    soft(b);
    dome(b, s, 1.25);
    brim(b, s, s.r * 0.5, 0.042);
    band(b, s, "hat band", 0.04, 0.085);
  },
  cap(b, s) {
    soft(b);
    dome(b, s, 1.12);
    b.ball("peak", [0, s.y + 0.015, s.z + s.r * 0.92], [s.r * 0.6, 0.038, s.r * 0.5], "hat", on({ blend: 0.02 }));
    b.ball("button", [0, s.y + s.high * 1.12, s.z], 0.045, "hat", on({ blend: 0.01 }));
  },
  helmet(b, s) {
    b.mesh("hat", { look: "metal", fine: 1.5 });
    dome(b, s, 1.2);
    band(b, s, "gold", 0.045, 0.04);
    b.mesh("plume", { look: "soft", fine: 1.5 });
    const up = s.y + s.high * 1.2;
    b.curve("feather", [[0, up - 0.02, s.z + 0.02], [0, up + 0.17, s.z - 0.04], [0, up + 0.15, s.z - 0.24], [0, up - 0.04, s.z - 0.38]],
      [0.05, 0.1, 0.085, 0.015], "accent", { mesh: "plume", bone: "head", blend: 0.08 });
  },
  tricorn(b, s) {
    soft(b);
    dome(b, s, 1.2);
    b.mesh("hat brim", { swept: true });
    // Three sides of the brim turned up, so the hat shows three corners.
    const out = s.r * 1.4, corners = [0, 1, 2].map((i) => [sin((i * 2 * PI) / 3) * out, s.y + 0.03, s.z + cos((i * 2 * PI) / 3) * out]);
    corners.forEach((a, i) => {
      const c = corners[(i + 1) % 3], mid = [0, 1, 2].map((k) => (a[k] + c[k]) / 2);
      const up = [mid[0] * 1.35, s.y + s.r * 0.56, s.z + (mid[2] - s.z) * 1.35];
      b.part("flap", "sheet", { points: [a, up, c, [c[0] * 0.3, s.y, s.z + (c[2] - s.z) * 0.3], [a[0] * 0.3, s.y, s.z + (a[2] - s.z) * 0.3]], thick: 0.045, inner: "hat" }, "hat", { mesh: "hat brim", bone: "head" });
      b.curve("trim", [a, up, c], [0.024, 0.03, 0.024], "gold", { mesh: "hat brim", bone: "head" });
    });
  },
  crown(b, s) {
    b.mesh("crown", { look: "metal", swept: true, shade: 0.2 });
    const r = min(s.r * 0.8, max(0.12, s.r)), y = s.y + s.high * 0.55;
    const at = loop(y, s.z, r * 0.82, 12).map(([x, h, z]) => {
      const p = b.hit([x, h + 1, z], [0, -1, 0]);
      return [x, max(y, p ? p[1] - 0.015 : y), z];
    });
    // The band rests low on the head: level with its highest point it would hover.
    const heights = at.map((p) => p[1]), low = Math.min(...heights);
    const level = low + (Math.max(...heights) - low) * 0.45;
    const ring = at.map(([x, , z]) => [x, level, z]);
    b.curve("band", ring, ring.map(() => 0.05), "crown", { mesh: "crown", loop: true, flat: 0.45, bone: "head" });
    ring.filter((_, i) => i % 2 === 0).forEach(([x, h, z]) => {
      b.cone("tine", [x, h, z], [x * 1.12, h + 0.17, s.z + (z - s.z) * 1.12], 0.055, "crown", { mesh: "crown", bone: "head" });
    });
    // A crown set high is held by short feet down to the head.
    ring.filter((_, i) => i % 3 === 0).forEach(([x, h, z]) => {
      const low = b.top(x, z, h - 0.04);
      if (h - low > 0.04) b.limb("foot of crown", [x, low - 0.02, z], [x, h, z], [0.025, 0.025], "crown", { mesh: "crown", bone: "head" });
    });
    b.mesh("jewel", { look: "shiny", swept: true });
    b.limb("jewel", [0, level - 0.005, ring[0][2] + 0.012], [0, level + 0.02, ring[0][2] + 0.016], [0.042, 0.038], "jewel", { mesh: "jewel", bone: "head" });
  },
};

export const HAT_KINDS = Object.keys(HATS);
export function hat(b, kind, head, most, eye) {
  HATS[Object.hasOwn(HATS, kind) ? kind : "cap"](b, seat(b, head, most, eye));
}
