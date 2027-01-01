# The exact engine

These files are not ours and are kept exactly as they were published. `tests/mech_exact.test.mjs` checks each by its SHA-256.

| Folder | Package | Version | Licence |
|---|---|---|---|
| `opencascade/` | [replicad-opencascadejs](https://www.npmjs.com/package/replicad-opencascadejs) (OpenCascade built for the web) | 1.2.1 | LGPL-2.1, in `opencascade/LICENSE` |
| `replicad/` | [replicad](https://www.npmjs.com/package/replicad) | 1.2.2 | MIT, in `replicad/LICENSE` |

The source of both is at <https://github.com/sgenoud/replicad>, of OpenCascade itself at <https://github.com/Open-Cascade-SAS/OCCT>.

You may put your own build of OpenCascade in its place: replace `replicad_single.js` and `replicad_single.wasm`. Comet Kit only calls it, in `mech/engine.mjs`, and has none of its code.
It is loaded when a part is made, and never before.
