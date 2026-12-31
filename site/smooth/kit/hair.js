// Hair for people, written in the measures of the hand made knight's head (middle y 1.7). A cap of
// hair lies over the skull and leaves the face open; locks and tails are added to it.

/** The cap: over the top and back of the skull, open at the face; `low` is where it ends. */
function cap(b, f, low, size = [0.43, 0.405, 0.425]) {
  b.mesh("mane", { look: "soft", fine: 1.4 });
  const on = { mesh: "mane", bone: "head" };
  b.ball("cap of hair", f(0, 1.74, -0.015), f.len(size), "hair", on);
  b.part("face room", "box", { at: f(0, 1.55, 0.47), size: f.len([0.46, 0.36, 0.34]), round: 0.24 * f.k }, undefined, { ...on, cut: true, blend: 0.03 });
  b.part("neck room", "box", { at: f(0, low - 0.32, 0), size: f.len([0.8, 0.32, 0.8]), round: 0.04 }, undefined, { ...on, cut: true, blend: 0.03 });
}

/** A fringe of locks over the brow. */
function fringe(b, f, many = 5, down = 0) {
  b.mesh("hair", { look: "soft", swept: true, shade: 0.35 });
  const locks = [
    [[0.13, 1.985, 0.262], [0.02, 1.935, 0.39], [-0.095, 1.912, 0.414], [-0.205, 1.872, 0.405]],
    [[0.15, 1.985, 0.25], [0.075, 1.928, 0.393], [0, 1.895, 0.424], [-0.068, 1.852, 0.428]],
    [[0.165, 1.985, 0.242], [0.14, 1.923, 0.39], [0.108, 1.888, 0.428], [0.068, 1.844, 0.428]],
    [[0.14, 1.985, 0.255], [0.21, 1.935, 0.34], [0.25, 1.893, 0.38], [0.262, 1.828, 0.405]],
    [[-0.05, 1.995, 0.272], [-0.16, 1.95, 0.345], [-0.242, 1.91, 0.355], [-0.282, 1.838, 0.39]],
  ];
  for (const points of locks.slice(0, many)) b.curve("lock", f.all(points.map(([x, y, z]) => [x, y - down, z - down * 0.5])), f.len([0.05, 0.062, 0.042, 0.007]), "hair", { mesh: "hair", bone: "head", flat: 0.72 });
}

const sides = (b, f, points, r) => b.curve("side lock", f.all(points), f.len(r), "hair", { mesh: "hair", bone: "head", mirror: true, flat: 0.8 });

const STYLES = {
  helmet(b, f) {
    b.ball("back hair", f(0, 1.71, -0.08), f.len([0.395, 0.36, 0.32]), "hair", { blend: 0.01, bone: "head" });
    fringe(b, f, 5, 0.022);
    sides(b, f, [[0.31, 1.68, 0.16], [0.345, 1.58, 0.18], [0.3, 1.47, 0.245]], [0.053, 0.05, 0.015]);
  },
  short(b, f) {
    cap(b, f, 1.55);
    fringe(b, f);
    sides(b, f, [[0.34, 1.75, 0.2], [0.37, 1.63, 0.19], [0.34, 1.52, 0.22]], [0.055, 0.05, 0.012]);
  },
  long(b, f) {
    cap(b, f, 1.47);
    fringe(b, f);
    b.curve("tresses", f.all([[0, 1.75, -0.2], [0, 1.46, -0.28], [0, 1.24, -0.29]]), f.len([0.34, 0.27, 0.17]), "hair", { mesh: "mane", bone: "head", blend: 0.1 });
    // The ends fall in waves and curl, one beside the other.
    for (const [x, low, turn] of [[0, 1.04, 0.03], [0.17, 1.12, 0.05], [-0.17, 1.12, -0.05]]) {
      b.curve("back lock", f.all([[x * 0.6, 1.55, -0.45], [x * 1.1 - turn * 0.6, 1.36, -0.47], [x * 1.2 + turn * 0.5, 1.2, -0.42], [x * 1.2, low, -0.36]]),
        f.len([0.09, 0.115, 0.085, 0.012]), "hair", { mesh: "hair", bone: "head", flat: 0.75 });
    }
    sides(b, f, [[0.33, 1.83, 0.17], [0.42, 1.66, 0.12], [0.37, 1.52, 0.17], [0.43, 1.37, 0.15], [0.39, 1.25, 0.21], [0.31, 1.25, 0.26]], [0.05, 0.085, 0.07, 0.072, 0.045, 0.01]);
  },
  tail(b, f) {
    cap(b, f, 1.55);
    fringe(b, f);
    b.curve("pony tail", f.all([[0, 1.9, -0.34], [0, 1.95, -0.6], [0, 1.66, -0.7], [0, 1.36, -0.62]]), f.len([0.09, 0.16, 0.13, 0.02]), "hair", { mesh: "mane", bone: "head", blend: 0.04 });
    b.mesh("tie", { swept: true });
    b.part("tie", "ring", { at: f(0, 1.915, -0.43), r: f.len([0.095, 0.035]), turn: [70, 0, 0] }, "accent", { mesh: "tie", bone: "head" });
  },
  bun(b, f) {
    cap(b, f, 1.55);
    fringe(b, f, 4);
    b.ball("bun", f(0, 2.14, -0.14), f.len([0.2, 0.18, 0.2]), "hair", { mesh: "mane", bone: "head", blend: 0.03 });
    sides(b, f, [[0.34, 1.75, 0.2], [0.38, 1.6, 0.2], [0.36, 1.47, 0.23]], [0.045, 0.045, 0.01]);
  },
  spiky(b, f) {
    cap(b, f, 1.55);
    fringe(b, f, 3);
    for (const [x, y, z] of [[0, 2.15, 0.08], [0.2, 2.08, 0.02], [-0.2, 2.08, 0.02], [0.08, 2.1, -0.18], [-0.12, 2.09, -0.17], [0.34, 1.93, -0.1], [-0.34, 1.93, -0.1], [0, 1.9, -0.39]]) {
      b.cone("spike of hair", f(x * 0.8, 1.74 + (y - 1.74) * 0.82, z * 0.8), f(x * 1.3, y + 0.11, z * 1.35 - 0.04), 0.12 * f.k, "hair", { mesh: "mane", bone: "head", blend: 0.05 });
    }
  },
};

export const HAIR_STYLES = Object.keys(STYLES).filter((s) => s !== "helmet");
export function hair(b, style, f) {
  STYLES[Object.hasOwn(STYLES, style) ? style : "short"](b, f);
}

/** A beard from cheek to cheek, under the mouth, and a moustache over it. */
export function beard(b, f, long = 1) {
  b.mesh("beard", { look: "soft", fine: 1.6 });
  const on = { mesh: "beard", bone: "head" };
  b.curve("beard", f.all([[-0.33, 1.6, 0.17], [-0.21, 1.44, 0.31], [0, 1.37, 0.37], [0.21, 1.44, 0.31], [0.33, 1.6, 0.17]]), f.len([0.05, 0.09, 0.11, 0.09, 0.05]), "beard", on);
  b.curve("beard end", f.all([[0, 1.37, 0.33], [0, 1.37 - 0.17 * long, 0.34], [0, 1.37 - 0.36 * long, 0.31]]), f.len([0.17, 0.13, 0.02]), "beard", { ...on, blend: 0.1 });
  b.curve("moustache", f.all([[0.015, 1.562, 0.43], [0.1, 1.548, 0.43], [0.19, 1.5, 0.37]]), f.len([0.035, 0.032, 0.01]), "beard", { ...on, mirror: true, blend: 0.02 });
}
