// Measures of a grown person: a few numbers in, joints and widths in metres out.
export const BODY = { sex: "f", age: 25, heads: 6.3, height: 1.68, shoulder: 1, waist: 1, hip: 1, chest: 1, limb: 1, muscle: 0.3, fat: 0.25, hands: 1, feet: 1, neck: 1 };

const mix = (a, b, t) => a + (b - a) * t;

export function measure(given = {}) {
  const b = { ...BODY, ...given };
  b.heads = Math.min(7, Math.max(5, b.heads));
  b.age = Math.max(18, b.age); // grown people only
  const man = b.sex === "m" ? 1 : 0, h = b.height, H = h / b.heads;
  const s = h / 1.7, fat = b.fat, mus = b.muscle, old = Math.max(0, (b.age - 45) / 40);
  const bulk = 1 + 0.35 * (fat - 0.25) + 0.22 * (mus - 0.3);
  const w = {
    shoulder: mix(0.158, 0.215, man) * s * b.shoulder * (1 + 0.25 * (mus - 0.3)),
    chest: mix(0.122, 0.17, man) * s * b.chest * bulk,
    waist: mix(0.102, 0.142, man) * s * b.waist * (1 + 0.9 * (fat - 0.25) + 0.1 * mus),
    hip: mix(0.156, 0.178, man) * s * b.hip * (1 + 0.55 * (fat - 0.25)),
    front: mix(0.098, 0.122, man) * s * bulk,
    back: mix(0.082, 0.108, man) * s * bulk,
    belly: mix(0.082, 0.108, man) * s * (1 + 1.3 * (fat - 0.25)),
    arm: mix(0.035, 0.056, man) * s * bulk,
    leg: mix(0.082, 0.096, man) * s * bulk,
    neck: mix(0.17, 0.27, man) * H * b.neck * (1 + 0.3 * (mus - 0.3) + 0.2 * (fat - 0.25)),
  };
  const chin = h - H * 0.99;
  const crotch = h * mix(0.41, 0.385, man) * b.limb;
  const shoulderY = chin - H * mix(0.3, 0.27, man);
  const y = {
    ankle: 0.085 * s, knee: crotch * 0.545, crotch, chin,
    hip: crotch + 0.085 * s, waist: mix(crotch, shoulderY, 0.48), rib: mix(crotch, shoulderY, 0.63),
    chest: mix(crotch, shoulderY, 0.76), armpit: mix(crotch, shoulderY, 0.82), hem: crotch + h * mix(0.098, 0.082, man), shoulder: shoulderY,
    neck: chin - H * 0.14, head: h - H / 2,
  };
  const sx = w.shoulder * 0.93, ax = 0.56, ay = -0.83;
  const upper = 0.158 * h * b.limb, fore = 0.135 * h * b.limb;
  const shoulder = [sx * 0.97, shoulderY - w.arm * 1.3, -0.008];
  const elbow = [shoulder[0] + ax * upper, shoulder[1] + ay * upper, -0.014];
  const wrist = [elbow[0] + ax * fore, elbow[1] + ay * fore, 0.012];
  const legX = w.hip * mix(0.54, 0.58, man);
  const joints = {
    shoulder, elbow, wrist,
    hip: [legX, y.hip - 0.02, 0], knee: [legX * 1.12, y.knee, 0.006], ankle: [legX * 1.22, y.ankle, -0.018],
  };
  const hand = { long: 0.1 * h * b.hands * (man ? 1.04 : 1), wide: mix(0.041, 0.055, man) * s * b.hands, thick: mix(0.017, 0.0235, man) * s };
  const foot = { long: mix(0.225, 0.27, man) * s * b.feet, wide: mix(0.047, 0.062, man) * s * b.feet };
  return { body: b, man, H, s, old, w, y, joints, hand, foot, height: h };
}
