// The makers lie in folders beside site/ in the repository, and beside the pages on the published site. This finds them in both, in a browser and in Node.
const ROOT = new URL(/\/site\/create\/[^/]*$/.test(new URL(import.meta.url).pathname) ? "../../" : "../", import.meta.url);
export const kit = (file) => import(new URL(file, ROOT).href);
export const workerAt = (file) => new URL(file, ROOT);
/** A file of site/ by its path there: on the published site the pages stand beside the makers. */
export const ofSite = (file) => (/\/site\/create\/[^/]*$/.test(new URL(import.meta.url).pathname) ? `site/${file}` : file);
/** The same file as bytes. */
export const kitBytes = async (file) => {
  const url = new URL(file, ROOT);
  if (url.protocol === "file:") return new Uint8Array(await (await import("node:fs/promises")).readFile(url));
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`${file} did not load (${answer.status})`);
  return new Uint8Array(await answer.arrayBuffer());
};
export const kitText = async (file) => {
  const url = new URL(file, ROOT);
  if (url.protocol === "file:") return (await import("node:fs/promises")).readFile(url, "utf8");
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`${file} did not load (${answer.status})`);
  return answer.text();
};
/** Where a maker that takes long says what it does; the page puts its own line here. */
export const progress = { say() {} };
/** On a computer: the folder where the person's own files lie (the output folder of the AI tools). A page has none. */
export const folder = { out: null };
