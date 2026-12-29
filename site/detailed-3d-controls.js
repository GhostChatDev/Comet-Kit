// Small, dependency-free helpers for the Detailed 3D viewer (site/detailed-3d.js).
// Pure JavaScript on purpose: node tests can import this file without three.js or a browser.
//
// Exports:
//   disposeLoaded(loaded)        free one loaded model: mesh geometries, materials, textures
//   resizeViewer({canvas, renderer, camera, dpr, dirty}) -> { changed, dirty }
//   createPresetLoader(config)   -> { selectPreset(id) } with a request serial; stale loads are disposed

/** Free one loaded model ({ group, materials?, textures? }). Safe with null or partial input. Returns the count disposed. */
export function disposeLoaded(loaded) {
  if (!loaded) return 0;
  let disposed = 0;
  const seen = new Set();
  const once = (thing, run) => {
    if (!thing || seen.has(thing)) return;
    seen.add(thing);
    run(thing);
    disposed += 1;
  };
  const disposeMaterial = (mat) => once(mat, (m) => m.dispose?.());
  const disposeTexture = (tex) => once(tex, (t) => { t.dispose?.(); t.image?.close?.(); });

  const group = loaded.group ?? (loaded.isObject3D ? loaded : null);
  group?.traverse?.((child) => {
    if (!child?.isMesh) return;
    once(child.geometry, (g) => g.dispose?.());
    const mats = Array.isArray(child.material) ? child.material : [child.material];
    for (const mat of mats) disposeMaterial(mat);
  });
  for (const mat of loaded.materials ?? []) disposeMaterial(mat);
  for (const tex of loaded.textures ?? []) disposeTexture(tex);
  return disposed;
}

/**
 * Match the canvas backing store and camera aspect to the canvas CSS box.
 * Returns whether anything changed and the resulting dirty state;
 * an idle resize touches nothing and preserves dirty.
 */
export function resizeViewer(config = {}) {
  const { canvas, renderer, camera } = config;
  if (!canvas || !renderer || !camera) return { changed: false, dirty: config.dirty ?? false };
  const ratio = config.dpr ?? config.devicePixelRatio ?? (typeof window !== "undefined" ? window.devicePixelRatio : 1);
  const dpr = Math.min(ratio || 1, 2);
  const w = Math.max(1, canvas.clientWidth || 1);
  const h = Math.max(1, canvas.clientHeight || 1);
  const targetW = Math.round(w * dpr);
  const targetH = Math.round(h * dpr);
  const changed = canvas.width !== targetW || canvas.height !== targetH || camera.aspect !== w / h;
  if (!changed) return { changed: false, dirty: config.dirty ?? false };
  if (canvas.width !== targetW || canvas.height !== targetH) renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix?.();
  return { changed: true, dirty: true };
}

/**
 * Build the preset loader for the viewer.
 * config (all optional except an item source):
 *   baseUrl        folder of the GLBs (default "./assets/detailed3d")
 *   fetch          fetch implementation (default globalThis.fetch)
 *   decode         async (ArrayBuffer) -> loaded model, e.g. loadGlbGroup
 *   manifest       { items } or () => { items }; or give getItem(id) -> item
 *   viewer         object with setModel(loaded) (null: download-only mode)
 *   onStart(item)  a load begins (set current id / filename)
 *   onStatus(text, isError)
 *   onDownload(disabled)   whether the download button must be disabled
 *   onBytes(bytes, item)
 *   onStats(item, bytesLen)
 * selectPreset(id) returns { item, bytes, loaded } on success, null when stale or failed.
 */
export function createPresetLoader(config = {}) {
  const baseUrl = config.baseUrl ?? "./assets/detailed3d";
  const fetchImpl = config.fetch ?? config.fetchImpl ?? globalThis.fetch?.bind(globalThis);
  const decode = config.decode ?? config.loadGlbGroup ?? config.loadGlb ?? null;
  const viewer = config.viewer ?? null;
  const onStart = config.onStart ?? (() => {});
  const onStatus = config.onStatus ?? (() => {});
  const onDownload = config.onDownload ?? (() => {});
  const onBytes = config.onBytes ?? (() => {});
  const onStats = config.onStats ?? (() => {});
  let getItem = config.getItem ?? null;
  if (!getItem && config.manifest) {
    const src = config.manifest;
    getItem = (id) => (typeof src === "function" ? src() : src)?.items?.find((x) => x.id === id) ?? null;
  }
  let loadSerial = 0;

  async function selectPreset(id, itemArg) {
    const item = itemArg ?? getItem?.(id) ?? null;
    if (!item) return null;
    const serial = ++loadSerial;
    onStart(item);
    onDownload(true);
    onStatus(`Loading ${item.name}…`);
    try {
      const res = await fetchImpl(`${baseUrl}/${item.file}`);
      if (!res?.ok) throw new Error(`HTTP ${res?.status}`);
      const bytes = await res.arrayBuffer();
      // Decode even a stale response: its GPU resources must be released when decoding finishes.
      const loaded = viewer && decode ? await decode(bytes) : null;
      if (serial !== loadSerial) {
        disposeLoaded(loaded);
        return null;
      }
      onBytes(bytes, item);
      onDownload(false);
      onStats(item, bytes.byteLength);
      if (viewer && loaded) viewer.setModel(loaded);
      onStatus(`Loaded ${item.name} (${item.triangles.toLocaleString()} triangles, ${Math.round(bytes.byteLength / 1024)} KB GLB).`);
      return { item, bytes, loaded };
    } catch (err) {
      if (serial !== loadSerial) return null;
      onDownload(true);
      onStatus(`Could not load ${item.file}: ${err?.message ?? err}`, true);
      return null;
    }
  }

  return { selectPreset };
}