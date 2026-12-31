// The solved numbers of our people, one small table each. A person without one keeps the plain form.
import tamsin from "./people/tamsin.json" with { type: "json" };
import bram from "./people/bram.json" with { type: "json" };
import ines from "./people/ines.json" with { type: "json" };
import ozren from "./people/ozren.json" with { type: "json" };
import noor from "./people/noor.json" with { type: "json" };
import kofi from "./people/kofi.json" with { type: "json" };

const TABLES = { Tamsin: tamsin, Bram: bram, Ines: ines, Ozren: ozren, Noor: noor, Kofi: kofi };

export const faceTable = (who) => TABLES[who?.like || who?.name] || null;
