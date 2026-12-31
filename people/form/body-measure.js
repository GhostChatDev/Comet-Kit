// Measures of a grown person: a few numbers in, joints and widths in metres out.
// Every number runs smoothly, so half way between two people is a person too.
export const BODY = { man: 0.5, height: 1.74, muscle: 0.4, fat: 0.25, shoulder: 1, hip: 1, legs: 1 };

const mix = (a, b, t) => a + (b - a) * t;

export function measure(given = {}) {
  const b = { ...BODY, ...given }, { man } = b, h = b.height, heads = 6.4, H = h / heads; // a larger head reads friendlier
  const s = h / 1.7, fat = b.fat - 0.25, mus = b.muscle - 0.4;
  const bulk = 1 + 0.32 * fat + 0.24 * mus;
  const w = {
    shoulder: mix(0.152, 0.186, man) * s * b.shoulder * (1 + 0.16 * mus),
    chest: mix(0.128, 0.158, man) * s * (0.6 + 0.4 * b.shoulder) * bulk,
    waist: mix(0.112, 0.138, man) * s * (0.7 + 0.3 * b.hip) * (1 + 1.35 * fat + 0.08 * mus),
    hip: mix(0.168, 0.158, man) * s * b.hip * (1 + 0.4 * fat),
    front: mix(0.092, 0.112, man) * s * bulk, back: mix(0.086, 0.106, man) * s * bulk,
    belly: mix(0.084, 0.1, man) * s * (1 + 2.1 * fat),
    arm: mix(0.0385, 0.049, man) * s * (1 + 0.4 * fat + 0.42 * mus),
    leg: mix(0.083, 0.086, man) * s * (1 + 0.42 * fat + 0.26 * mus),
    neck: mix(0.049, 0.062, man) * s * (1 + 0.3 * mus + 0.25 * fat),
  };
  const chin = h - H * 0.99, crotch = h * 0.468 * b.legs, shoulderY = chin - H * 0.27;
  const y = {
    ankle: 0.085 * s, knee: crotch * 0.56, crotch, chin,
    hip: crotch + 0.08 * s, waist: mix(crotch, shoulderY, 0.45), rib: mix(crotch, shoulderY, 0.6),
    chest: mix(crotch, shoulderY, 0.745), armpit: mix(crotch, shoulderY, 0.8), shoulder: shoulderY,
    neck: chin - H * 0.14, head: h - H / 2,
  };
  const ax = 0.6, ay = -0.8, upper = 0.163 * h, fore = 0.142 * h;
  const shoulder = [w.shoulder * 0.95, shoulderY - w.arm * 0.78, -0.012];
  const elbow = [shoulder[0] + ax * upper, shoulder[1] + ay * upper, -0.02];
  const wrist = [elbow[0] + ax * fore, elbow[1] + ay * fore, 0.012];
  const legX = w.hip * 0.53;
  const joints = {
    shoulder, elbow, wrist,
    hip: [legX, y.hip, 0], knee: [legX * 1.04, y.knee, 0.012], ankle: [legX * 1.06, y.ankle, -0.02],
  };
  const hand = { long: 0.1 * h * mix(0.96, 1.02, man), wide: mix(0.04, 0.047, man) * s, thick: mix(0.0155, 0.019, man) * s };
  const foot = { long: mix(0.232, 0.262, man) * s, wide: mix(0.042, 0.049, man) * s };
  return { body: b, man, old: 0, s, H, height: h, w, y, joints, hand, foot };
}
