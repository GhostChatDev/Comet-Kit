# Comet Kit: a separate detailed 3D maker

**Status:** Plan only. No code, art, imports, or device tests were run for this plan.

**Target:** The screenshots show a collectible look: recognizable shapes, believable folds and materials, fine details in the right places, and lighting that shows the forms. They don't establish how those models were built or how clean their meshes are. Match the finish, not the model or triangle count.

**First asset:** One original lantern-keeper bust, with a strong collar, heavy cloth, and worn bronze. Start with the head and shoulders, not hands, feet, animation, or a full-body character maker. Look at three plain silhouettes first; only finish the one the owner picks. This is a tool study, not permission to open a game art gate.

## Keep the existing build visible

- **Proposed page:** `site/detailed-3d.html`, with its own viewer code and its own versioned recipe. Keep the generator in a separate folder. The existing Studio, 3D, Hero, Make, Farm, Gallery, Pixel, Machine Parts and Audio tools keep their links, routes, data, and exports.
- Prototype by direct URL only. After approval, add **one extra** Home navigation link. Don't replace a card, change what opens by default, alter an old recipe or save, or load the new viewer on existing pages.
- Static phone viewer: turn the model, switch between clay and finished looks, reset view, and download the exact GLB shown. If WebGL is unavailable, show a still and keep the download usable. No accounts, server, uploads, or AI calls. Blender runs on the build machine, not on the phone.
- Comet's pack rules still apply. Review the prototype privately first; don't publish a new member pack or copy reference assets into Comet.
- The current site copier takes top-level pages and `site/assets/` (`tools/make_site.py:58–71`). Use those existing publishing paths for the page and approved preview files; no new deploy pipeline. The Home nav and existing 3D card are at `site/index.html:76,96–105`.

## Build order and proof

| Stage | Build | Pass before moving on |
|---|---|---|
| 1. Clay | Use a seeded recipe and a local Blender Python builder. Make three head/collar silhouettes from the same recipe family. Keep forms simple and inspect the back, not just a flattering front view. | A comparison sheet at phone size and a close-up from the same camera. Owner picks one silhouette. |
| 2. Shape and material | Add eyelid and cheek forms, collar thickness, main folds and a few seams. Generate cloth, leather and bronze from distinct rules. Start with one collar-and-clasp sample to prove the material behavior before texturing the whole bust. | Show the same views in clay and with materials, under neutral light and moving side light. No obvious floating trim, stretched weave or all-over grunge. Fix the weakest visible fault before expanding. |
| 3. Export | Generate a lighter mesh from the same design. Keep outline and major folds in geometry; bake fine relief and surface detail. Export one self-contained GLB, with textures embedded, and keep the editable local source and recipe. | Reopen the exact file in a separate Blender scene and in Godot. Compare front, side, back and face against the master. Check dimensions, orientation, normal direction, texture seams and triangle count. |
| 4. Separate viewer | Ship only the approved model to the static page with rotate, material modes, reset and download. Render on interaction rather than spinning forever. Keep Blender and the heavy source off the site. | Browser checks at phone, tablet and desktop widths. On a physical phone, turn the model, save the GLB and reopen the saved file in a GLB-capable viewer. Record the device, browser and first problem. |
| 5. Keep the old tools intact | Add the new link without modifying old routes or tool behavior. Keep old tests as-is. | Compare visible Home links, confirm all old links still open, run existing checks, and smoke-test the older 3D GLB/STL flow and Hero sheet download. |

## The math we would actually use

- **Shape:** Build the head and neck from cross-section rings. Each ring has a height, center, width and depth. Interpolate those with smooth curves, then place eyelids, brows and mouth from named landmarks. Give the collar and cuffs real thickness by sweeping a profile along a guide curve. Use separate pieces where materials or seams should visibly meet.
- **Folds:** Place a small set of curved ridges starting at actual pull points such as a collar fastening or shoulder seam. A useful first profile is `height = amplitude × exp(−(distance / width)²) × fade`, where distance is to the fold guide and fade tapers it along the guide. Add cloth weave along the surface directions as a fine bump, not as a fold or a field of random noise.
- **Stitches and edge wear:** Space stitches by distance along a seam, not by curve sample number. Limit bronze wear to selected exposed edges and handling zones. Put darker deposits in selected recesses, not over the whole model. Use seeded variation for tiny differences, never to decide the composition.
- **Materials:** Bake separate base colour, tangent-space normal, occlusion, roughness and metallic data. Pack occlusion/roughness/metallic in RGB for the portable edition. Keep studio shadows out of base colour. Match the triangulation and tangent basis between the bake and export; a normal map should make a dent look like a dent under moving light.
- **Budget:** Don't target a screenshot's polygon count. As provisional starting caps for the single bust, try **20,000 triangles and a 3 MB GLB**. These are targets, not achieved numbers. Measure file size and phone behavior, and keep detail where the side-by-side render shows a loss. Repeat the same recipe with the same seed and compare topology, bounds and material outputs with a pinned tool version; don't require identical render bytes across machines.

## What the attached repositories contribute

| Reference | What to take, and what to leave out |
|---|---|
| **Remi and Nerin Adventure** | Its figure builder demonstrates recipe → geometry and paint → inspection sheet, including directions and face close-up (`tools/pictures/pnt_make.py:33–49,52–93,172–205`). Reuse the method, not its assets, character code, or rig. |
| **blender-skills** | Use its high-to-low bake checks, material channel conventions and multi-angle mesh review as the checklist (`skills/blender-texture-baking/SKILL.md:14–27,35–58`; `skills/blender-pbr-materials/SKILL.md:25–43,46–62`; `skills/blender-asset-qa/SKILL.md:14–31,48–54`). |
| **ghost-game-skills** | The one-look guide gives the model a coherent palette, light direction, and a short list of things not to do. Review it at real viewing size before making variants (`skills/1-art-and-sprites/one-look-style-guide/SKILL.md:17–37,58–65`). |
| **Hunyuan3D-2.1** | A useful comparison: its README describes trained shape and texture models and physically based textures (`README.md:43–47,79–87,143–150`). Keep shape and materials as separate steps, but don't use the model weights or GPU pipeline. No promise of arbitrary prompt-to-3D. |
| **blender-plugin** | Useful for the idea of a separate creation panel and explicit apply actions. Its hosted generation, account and online requirements stay out (`README.md:17–37,108–115`). |
| **mcp-for-blender** | Optional inspiration for inspecting the scene while developing. Its bridge is for agent control and isn't needed to generate the model locally or view it on the phone (`README.md:8–12,66–70,193–200`). |
| **Godot** | Use it to reopen the finished GLB, not to build the mesh. Its `GLTFDocument` supports file import and scene conversion (`modules/gltf/doc_classes/GLTFDocument.xml:28–37,65–74`), and the tangent note is relevant to normal maps (`:168–170`). |
| **godot-mcp / godot-build-scripts** | MCP can run a project and capture logs (`godot-mcp/README.md:56–76`); the other repo describes engine release builds, not asset creation (`godot-build-scripts/README.md:1–10,31–34`). Neither is a runtime dependency for this feature. |
| **ghost-coding-math-skills** | Only `LICENSE` was visible in the file listing. The README could not be read, so no technique is attributed to this repo. |
| **Comet Kit / Three.js** | Comet already has a local Three.js preview (`site/three-scene.mjs:1–3,56–90,131–143`) and a CAD exporter that writes geometry and flat colour (`cad/glb.mjs:65–86`). Leave both as they are. Use a separate viewer that opens the actual textured GLB. The Three.js `GLTFLoader` example was checked via Context7; confirm addon compatibility with Comet's vendored version during the build. |

**Recommendation:** Build one clay head-and-collar first. If that shape does not hold up from the side and back, no amount of baking or lighting will fix it. Don't start the full character or more presets until the first exported bust looks good on the phone.
