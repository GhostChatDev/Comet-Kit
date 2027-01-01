// How a look is drawn in the 3D window: anime light in two steps with an ink line, or real pixels.

/** A material that keeps the face bright and gives the rest two tones, light and a cool shade. */
export function animeMaterial(THREE, { face = false, ...options }) {
  const m = new THREE.MeshStandardMaterial({ ...options, roughness: 1, metalness: 0 });
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace("#include <opaque_fragment>", `
      float own = max(dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)), 0.004), lit = dot(outgoingLight, vec3(0.3, 0.6, 0.1)) / own;
      outgoingLight = diffuseColor.rgb * mix(vec3(0.60, 0.56, 0.74), vec3(1.10), max(smoothstep(0.56, 0.60, lit), ${face ? "0.92" : "0.0"}));
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `anime ${face}`;
  return m;
}

/** The ink line round one shape: the same shape a little fatter, seen from inside. */
export function inkLine(THREE, geometry, width) {
  const m = new THREE.MeshBasicMaterial({ color: "#1b1830", side: THREE.BackSide });
  m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace("#include <begin_vertex>", `vec3 transformed = position + normal * ${width.toFixed(4)};`); };
  const line = new THREE.Mesh(geometry, m);
  line.raycast = () => {};
  return line;
}

const DOTS = `
  uniform sampler2D seen; uniform float big; uniform ivec2 many;
  vec4 at(ivec2 p) { return (p.x < 0 || p.y < 0 || p.x >= many.x || p.y >= many.y) ? vec4(0.0) : texelFetch(seen, p, 0); }
  void main() {
    ivec2 p = ivec2(gl_FragCoord.xy / big);
    vec4 c = at(p);
    bool own = c.a > 0.9, line = false;
    if (!own) for (int i = 0; i < 4; i++) { vec4 n = at(p + ivec2(i == 0 ? 1 : i == 1 ? -1 : 0, i == 2 ? 1 : i == 3 ? -1 : 0)); if (n.a > 0.9) { c = vec4(n.rgb * 0.10, 1.0); line = true; } }
    gl_FragColor = vec4(c.a > 0.0 ? c.rgb / c.a : vec3(0.0), c.a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    if (own) { // few colours: seven steps of light, and rounded shades
      float v = max(max(gl_FragColor.r, gl_FragColor.g), max(gl_FragColor.b, 0.001));
      gl_FragColor.rgb = floor(gl_FragColor.rgb / v * (floor(v * 7.0 + 0.5) / 7.0) * 20.0 + 0.5) / 20.0;
    }
    gl_FragColor.rgb *= gl_FragColor.a;
  }`;

/** Draws the scene as whole pixels, about `dots` from top to bottom, with a dark line round the hero. */
export function createDots(THREE) {
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const material = new THREE.ShaderMaterial({
    uniforms: { seen: { value: target.texture }, big: { value: 1 }, many: { value: [1, 1] } }, blending: THREE.NoBlending, depthTest: false, depthWrite: false,
    vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: DOTS,
  });
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material), scene = new THREE.Scene(), eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  sheet.frustumCulled = false;
  scene.add(sheet);
  function draw(renderer, world, camera, dots) {
    const { width, height } = renderer.domElement, big = Math.max(1, Math.round(height / dots)), many = [Math.ceil(width / big), Math.ceil(height / big)];
    if (target.width !== many[0] || target.height !== many[1]) target.setSize(...many);
    material.uniforms.big.value = big;
    material.uniforms.many.value = many;
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(world, camera);
    renderer.setRenderTarget(null);
    renderer.render(scene, eye);
  }
  return { draw };
}
