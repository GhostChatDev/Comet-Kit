// The solved numbers of our people, one small table each. A person without one keeps the plain form.
import tamsin from "./people/tamsin.json" with { type: "json" };
import bram from "./people/bram.json" with { type: "json" };
import ines from "./people/ines.json" with { type: "json" };
import ozren from "./people/ozren.json" with { type: "json" };
import noor from "./people/noor.json" with { type: "json" };
import kofi from "./people/kofi.json" with { type: "json" };

const TABLES = { Tamsin: tamsin, Bram: bram, Ines: ines, Ozren: ozren, Noor: noor, Kofi: kofi };

const mixed = new Map(), blend = (a, b, k) => (Array.isArray(a) ? a.map((v, i) => blend(v, b[i], k)) : typeof a === "number" ? a * k + b * (1 - k) : a);
/** A face between two parents: waves are sums, so both parents' waves count, each in its share. */
function between(one, two, share) {
  const key = `${one}|${two}|${share}`;
  if (!mixed.has(key)) {
    const a = TABLES[one], b = TABLES[two], part = (t, k) => t.waves.map((w) => [...w.slice(0, 5), ...w.slice(5).map((v) => v * k)]);
    mixed.set(key, { waves: [...part(a, share), ...part(b, 1 - share)], tone: { ...a.tone, all: blend(a.tone.all, b.tone.all, share) }, eye: { ...a.eye, ...Object.fromEntries(["move", "grow"].filter((k) => k in a.eye && k in b.eye).map((k) => [k, blend(a.eye[k], b.eye[k], share)])) }, brow: blend(a.brow, b.brow, share) });
    if (mixed.size > 12) mixed.delete(mixed.keys().next().value);
  }
  return mixed.get(key);
}
/** `who.mix`: [the other parent, the first one's share]. */
export const faceTable = (who) => { const own = TABLES[who?.like || who?.name]; return own && who.mix && TABLES[who.mix[0]] ? between(who.like, ...who.mix) : own || null; };
