// The painted fighters: finished files with a full body, painted light and all nine moves. Who made them and how is not here, only the files.
const one = (id, name) => ({ id, name, group: "painted", file: `./assets/painted/${id}.glb`, picture: `./assets/painted/${id}.webp` });
export const PAINTED = [one("kick-fighter", "Kick fighter, painted"), one("monk-fighter", "Monk fighter, painted")];

/** In the file a move that goes round is called "walk-loop", so that Godot repeats it. Our stage calls it "walk". */
export function asShown(person) {
  const plain = (name) => name.replace(/-loop$/, ""), names = Object.keys(person.clips);
  return { ...person, clips: Object.fromEntries(names.map((n) => [plain(n), person.clips[n]])), report: { ...person.report, moves: names.map(plain) } };
}
