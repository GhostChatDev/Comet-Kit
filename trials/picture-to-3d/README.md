# Picture to 3D: stopped trials

Moved here from Ghost Game Skills on 31 December 2026. Not finished, and no part of Comet Kit: nothing calls it. No pictures and no trained models are in this folder.

**What works**
- Cutting a figure out of a plain picture, about 5 seconds each on a Mac with an M5 chip. Eight example pictures came out clean, a white beard whole.
- A clean closed shape from one picture, with fingers and a back, about 3 minutes.
- The front looks much like the picture. A strict judge gave the four fronts 62 to 82 of 100.

**What does not work**
- Sides and backs. One picture does not show them. The same judge gave the four figures 30, 35, 35 and 40, by their weakest view.
- The AI painter (`hue.py`) made believable backs, but also a white back of the head and a turquoise hand, and it paints differently with every start number. About a minute a figure. Stopped by the owner; no judge saw its result.
- Small things: glasses, teeth and thin fingers break when the shape is made light.
- The older tool on 20 character sheets: floor slabs under feet, white rims, holes in white beards, torn sides. The newer one never saw those sheets.

| AI used | For what | Licence of code and model | May the result be sold? |
|---|---|---|---|
| TripoSR | shape, older tool (`sheet-tool/`) | MIT | yes |
| BiRefNet | cutting out (`cut.py`) | MIT | yes |
| TripoSG | shape (`sg.py`) | MIT, parts Apache 2.0 | yes |
| DINOv2 | looks at the picture for TripoSG and TRELLIS | Apache 2.0 | yes |
| TRELLIS | the stopped painter (`hue.py`) | MIT | yes |

Read on 31 December 2026 at the code repositories and on huggingface.co. This is no legal advice. **Not checked:** with which pictures these models were trained.
Never use these parts that TripoSG brings along, they are not free for sale: `RMBG-1.4` (`scripts/briarmbg.py`), `diso`, and `triposg/flashvdm/` (own terms, not for the EU). They were not used here.
The picture itself must be yours too.

**What is where:** `sheet-tool/` is the older tool with its notes and test; `sheet-tool/tsr/` is TripoSR's code with its licence. `ai-trials/` are the newer scripts.
`sg.py` and `hue.py` expect the programs and models in `../code-TripoSG` and `../weights`; they are not in this folder.

**The owner's next idea, not begun:** one sheet with front, left side and back; shape first, in grey; then colours only from the drawings. `make_from_picture` already reads such a sheet (`photo/views.mjs`).
