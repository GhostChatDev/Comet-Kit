// Cloth and long hair by math: each is a weight on a spring. It hangs down when the trunk leans,
// streams back when the person moves on, flies up in a fall and swings on after a turn.
// The trunk and legs come from a move's `body`; this adds the cloth bones to every moment of it.
const STEPS = 96;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Run a damped spring after `target` (a list of STEPS values); a clip that goes round settles first. */
function spring(target, dt, loop, stiff, damp) {
  let at = target[0], speed = 0;
  const made = [...target];
  for (let round = 0; round < (loop ? 4 : 1); round += 1) for (let i = 0; i < target.length; i += 1) {
    for (let part = 0; part < 4; part += 1) { // small steps keep it calm
      speed += (stiff * (target[i] - at) - damp * speed) * (dt / 4);
      at += speed * (dt / 4);
    }
    made[i] = at;
  }
  return made;
}

/** { id, seconds, frames, loop, pose } from a move: its body, and the cloth that answers it. */
export function swung(rig, move) {
  const { seconds, loop = false, wind, body } = move, count = STEPS + 1, dt = seconds / STEPS;
  // A clip that goes round ends where it began; one that plays once stops at its last pose.
  const time = (t) => (loop ? t % 1 : Math.min(t, 0.999999));
  const poses = Array.from({ length: count }, (_, i) => body(rig, time(i / STEPS)));
  const heights = poses.map((p) => p.root.dy);
  const back = [], twist = [];
  poses.forEach((p, i) => {
    const t = i / STEPS, lean = (p.chest?.fwd || 0) + (p.hips?.fwd || 0);
    const rise = (heights[Math.min(STEPS, i + 1)] - heights[Math.max(0, i - 1)]) / (2 * dt);
    const flutter = loop ? Math.sin(t * Math.PI * 8) * 7 * wind(t) : 0;
    back.push(clamp(-46 * wind(t) - 0.65 * lean + 0.55 * Math.min(0, rise) + flutter, -72, 30));
    twist.push(clamp(-((p.chest?.ry || 0) + (p.hips?.ry || 0)) * 0.45, -20, 20));
  });
  const first = spring(back, dt, loop, 110, 11), second = spring(first, dt, loop, 80, 9), side = spring(twist, dt, loop, 90, 8);
  const has = new Set(rig.joints.map((j) => j.name));
  const at = (list, t) => { const x = t * STEPS, i = Math.min(STEPS - 1, Math.floor(x)), k = x - i; return list[i] * (1 - k) + list[i + 1] * k; };

  function pose(t) {
    const now = time(t), made = body(rig, now);
    // a move that plays once brings its cloth to rest at the end
    const rest = loop ? 1 : 1 - clamp((now - 0.84) / 0.16, 0, 1);
    const a = at(first, now) * rest, b = at(second, now) * rest, c = at(side, now) * rest;
    const thighs = [made.leg_l?.fwd || 0, made.leg_r?.fwd || 0];
    const cloth = {
      cape: { fwd: a * 0.8, rz: c * 0.5 }, cape2: { fwd: (b - a) * 0.8 - a * 0.2, rz: c * 0.4 },
      // the coat's back follows the leg that goes back, its front the one that comes up
      tail: { fwd: clamp(Math.min(a * 0.45, Math.min(...thighs) * 0.55), -48, 10), rz: c * 0.3 },
      front: { fwd: clamp(Math.max(...thighs) * 0.6, 0, 55) },
      beard: { fwd: clamp(-b * 0.22 - (made.head?.fwd || 0) * 0.5, -8, 26), rz: c * 0.2 },
      locks: { fwd: clamp(b * 0.5 - (made.head?.fwd || 0) * 0.6, -40, 20), rz: c * 0.35 },
    };
    for (const [name, turn] of Object.entries(cloth)) if (has.has(name)) made[name] = turn;
    return made;
  }
  return { id: move.id, label: move.label, seconds, frames: move.frames, loop, pose };
}
