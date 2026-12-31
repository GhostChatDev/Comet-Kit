// The wishes the mesh sweep tries: every kind with several changes at once, the list cut in parts.
import { KINDS } from "../site/smooth/wish.js";

const MIXES = [
  { age: "baby", wings: "bee", hat: "wizard", tail: "long" },
  { chub: 1.3, legs: 1.3, wings: "feather", horns: true, cape: true, sword: true, shield: true },
  { chub: 0.7, head: 0.85, crown: true, scarf: true, glasses: true, backpack: true, staff: true, mood: "angry" },
  { oneEye: true, spikes: true, stripes: true, spots: true, bow: true, wings: "skin", mood: "sleepy", age: "old" },
];

export function mixOf(part, parts) {
  const all = KINDS.flatMap((kind, k) => [0, 1].map((n) => {
    const i = (k + n * 2) % MIXES.length;
    return [`${kind} mix ${i + 1}`, { kind, ...MIXES[i], seed: n + 1 }];
  }));
  return all.filter((_, i) => i % parts === part);
}
