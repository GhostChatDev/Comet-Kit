// Names a person or an AI typed, made safe for files: an emoji is never cut in half (Godot then refuses the whole file),
// and no file is called what Windows keeps for itself, such as con or nul.
const DEVICE = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;

/** The first letters of a text, counted as people see them; half an emoji becomes the sign for an unknown letter. */
export const shortName = (v, most = 40) => [...String(v ?? "")].map((c) => (c.length === 1 && c >= "\ud800" && c <= "\udfff" ? "\ufffd" : c)).slice(0, most).join("");

export const notDevice = (name) => (DEVICE.test(name) ? `${name}_` : name);

/** A plain file name of small letters and numbers; `usual` when nothing is left. */
export const fileName = (v, usual = "thing", gap = "_", most = 40) => {
  const plain = String(v ?? "").toLowerCase().replace(/[^a-z0-9]+/g, gap).slice(0, most), from = plain.startsWith(gap) ? 1 : 0, to = plain.length - (plain.endsWith(gap) ? 1 : 0);
  return notDevice(plain.slice(from, to) || usual);
};
