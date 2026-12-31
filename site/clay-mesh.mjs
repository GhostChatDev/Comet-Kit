// A clay hero in the 3D window: one soft skin that its bones pull along. Lengths are cells, as in the recipe.

/** `made` = { skin, bones, moves, pictures } from clay-worker.js. */
export function clayMesh(THREE, made) {
  const { skin, bones } = made, geometry = new THREE.BufferGeometry();
  for (const [name, list, wide] of [["position", skin.pos, 3], ["normal", skin.nrm, 3], ["tangent", skin.tan, 4], ["uv", skin.uv, 2], ["skinWeight", skin.weights, 4]]) geometry.setAttribute(name, new THREE.Float32BufferAttribute(list, wide));
  geometry.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(skin.joints, 4));
  geometry.setIndex(new THREE.BufferAttribute(skin.idx, 1));
  const material = new THREE.MeshStandardMaterial({ metalness: 0, roughness: 1 }), mesh = new THREE.SkinnedMesh(geometry, material), group = new THREE.Group();
  const own = bones.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; return b; });
  // The bones are told where they are, in cells; the group brings all of it to the size of the stage.
  mesh.bindMode = THREE.DetachedBindMode;
  mesh.bind(new THREE.Skeleton(own, bones.map(({ pivot }) => new THREE.Matrix4().makeTranslation(...pivot.map((v) => -v)))), new THREE.Matrix4());
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  const moves = new Map(made.moves.map((m) => [m.id, m]));

  /** New pictures on the same skin: the quick ones first, the fine ones when they are done. */
  function paint({ size, base, normal, orm }) {
    const old = [material.map, material.normalMap, material.roughnessMap];
    const [map, normalMap, rough] = [base, normal, orm].map((list, i) => {
      const t = new THREE.DataTexture(list, size, size, THREE.RGBAFormat);
      if (i === 0) t.colorSpace = THREE.SRGBColorSpace;
      t.magFilter = THREE.LinearFilter;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.generateMipmaps = true;
      t.anisotropy = 4;
      t.needsUpdate = true;
      return t;
    });
    Object.assign(material, { map, normalMap, roughnessMap: rough, aoMap: rough, aoMapIntensity: 0.7, needsUpdate: true });
    old.forEach((t) => t?.dispose());
  }

  /** Stand in moment `t` (0 to 1) of a move, between its two nearest poses. No move: its own stand, with the cloth hanging. */
  function pose(id, t) {
    const move = moves.get(id) || moves.get("idle"), at = (moves.has(id) ? t % 1 : 0) * (move.poses - 1), a = Math.floor(at), k = at - a, wide = bones.length * 12;
    own.forEach((bone, b) => {
      const i = (a * wide) + b * 12, j = Math.min(move.poses - 1, a + 1) * wide + b * 12, v = (n) => move.data[i + n] * (1 - k) + move.data[j + n] * k;
      bone.matrixWorld.set(v(0), v(1), v(2), v(9), v(3), v(4), v(5), v(10), v(6), v(7), v(8), v(11), 0, 0, 0, 1);
    });
  }

  paint(made.pictures);
  pose("", 0);
  const dispose = () => { geometry.dispose(); material.map.dispose(); material.normalMap.dispose(); material.roughnessMap.dispose(); material.dispose(); mesh.skeleton.dispose(); };
  return { group, paint, pose, dispose };
}
