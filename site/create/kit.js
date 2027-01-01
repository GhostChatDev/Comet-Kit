// The makers lie in folders beside site/ in the repository, and beside the pages on the published site. This finds them in both, in a browser and in Node.
const ROOT = new URL(/\/site\/create\/[^/]*$/.test(new URL(import.meta.url).pathname) ? "../../" : "../", import.meta.url);
export const kit = (file) => import(new URL(file, ROOT).href);
export const kitText = async (file) => {
  const url = new URL(file, ROOT);
  if (url.protocol === "file:") return (await import("node:fs/promises")).readFile(url, "utf8");
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`${file} did not load (${answer.status})`);
  return answer.text();
};
