"""People as sprite sheets, from their 3D models to finished pixel art, in one command:

    python3 tools/sprites/make.py                      all people, both sheets
    python3 tools/sprites/make.py knight bard          only these
    python3 tools/sprites/make.py knight --sheet more  only run, jump, hurt, fall, cheer and the job's own action
    python3 tools/sprites/make.py knight --out FOLDER  somewhere else than pixel/people/sprites

Needs node with playwright (NODE_PATH may point at it), numpy and pillow. Who there is: people.json."""
import argparse
import json
import shutil
import subprocess
import sys
import tempfile
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from tools.sprites import dots, face, smear  # noqa: E402

PEOPLE = json.loads((ROOT / "tools/sprites/people.json").read_text())
SHEETS = ("base", "more")


def pack(cells, rows, ground, middle):
    """{(row, i): RGBA} -> the sheet and its JSON: one cell size, the feet always on the same spot."""
    boxes = np.array([Image.fromarray(c).getbbox() for c in cells.values()])
    half = int(max(middle - boxes[:, 0].min(), boxes[:, 2].max() - middle)) + 2
    top, bottom = int(boxes[:, 1].min()) - 2, int(boxes[:, 3].max()) + 2
    w, h = half * 2, bottom - top
    sheet, meta = Image.new("RGBA", (w * max(r["frames"] for r in rows), h * len(rows))), []
    for n, r in enumerate(rows):
        for i in range(r["frames"]):
            sheet.paste(Image.fromarray(cells[n, i]).crop((middle - half, top, middle + half, bottom)), (i * w, n * h))
        meta.append({"view": r["view"], "clip": r["clip"], "y": n * h, "frames": r["frames"], "fps": max(1, round(60 * r["frames"] / sum(r["ticks"]))), "ticks": r["ticks"], **{k: r[k] for k in ("hit", "stride") if r.get(k) is not None}})
    return sheet, {"kind": "pixel", "cell": [w, h], "pivot": [half, ground - top], "tile": False, "rows": meta}


def row(name, src, n):
    """The finished pictures of one row."""
    facts = json.loads((Path(src) / "facts.json").read_text())
    tones, r, out = dots.ramps([(c["name"], c["rgb"]) for c in facts["colours"]]), facts["rows"][n], []
    for i in range(r["frames"]):
        a, what, depth = dots.draw(Path(src) / f"{r['view']}_{r['clip']}{i}.png", facts, tones)
        a = smear.put(a, depth / facts["metres"], *(r["faces"][i].get(k) for k in ("sweep", "lands", "sparks")), PEOPLE[name].get("comet"), r["faces"][i].get("rush"), r["faces"][i].get("spot"))
        # Who has no skin, such as a robot, keeps the face that was built for it.
        out.append(face.put(a, what, depth, r["faces"][i], "blink" if i == r.get("blink") else r["clip"], facts, tones, PEOPLE[name]) if "skin" in facts["palette"] else a)
    return out


def few(picture):
    """The same dots, each stored as a number in a list of colours: a third of the bytes."""
    a = np.asarray(picture); flat = a.reshape(-1, 4).astype(np.uint32) @ np.array([1 << 24, 1 << 16, 1 << 8, 1], np.uint32) * (a[..., 3].reshape(-1) > 0)
    colours, own = np.unique(flat, return_inverse=True)
    if len(colours) > 256 or colours[0] != 0:
        return picture, {}
    small = Image.fromarray(own.reshape(a.shape[:2]).astype(np.uint8), "P")
    small.putpalette([int(c >> s & 255) for c in colours for s in (24, 16, 8)])
    return small, {"transparency": 0}


def index(out):
    """The list the studio page reads: who is there, and which sheets."""
    out = Path(out); there = [n for n in PEOPLE if (out / f"{n}.json").exists()]
    (out / "index.json").write_text(json.dumps({"people": [{"name": n, "group": PEOPLE[n]["model"].split("/")[0], "more": (out / f"{n}_more.json").exists()} for n in there]}, indent=1) + "\n")


def parts(facts):
    """Every colour of the person and the tones drawn from it, so that a page can dress them anew."""
    hexes = lambda c: "#%02x%02x%02x" % tuple(int(v) for v in c)
    return [{"name": c["name"], "colour": hexes(c["rgb"]), "tones": list(dict.fromkeys(hexes((t * 255).round()) for t in tones))} for c, tones in zip(facts["colours"], dots.ramps([(c["name"], c["rgb"]) for c in facts["colours"]]))]


def save(name, sheet, src, rows, out):
    facts = json.loads((src / "facts.json").read_text())
    cells = {(n, i): a for n, r in enumerate(rows) for i, a in enumerate(r.result())}
    picture, meta = pack(cells, facts["rows"], facts["ground"], facts["w"] // 2)
    file = Path(out) / (name if sheet == "base" else f"{name}_{sheet}")
    file.parent.mkdir(parents=True, exist_ok=True)
    small, how = few(picture)
    small.save(file.with_suffix(".png"), optimize=True, **how)
    file.with_suffix(".json").write_text(json.dumps({"kind": "pixel", "name": name, **{k: v for k, v in meta.items() if k != "kind"}, "parts": parts(facts)}))
    print(f"{file.name}: {meta['cell'][0]} x {meta['cell'][1]}, {len(picture.getcolors(1 << 24)) - 1} colours", flush=True)
    shutil.rmtree(src)


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("names", nargs="*", metavar="name"); p.add_argument("--sheet", choices=SHEETS); p.add_argument("--out", default=ROOT / "pixel/people/sprites"); p.add_argument("--jobs", type=int, default=6)
    a = p.parse_args()
    if set(a.names) - set(PEOPLE):
        p.error(f"not in people.json: {', '.join(sorted(set(a.names) - set(PEOPLE)))}")
    jobs = [f"{n}:{s}:{PEOPLE[n]['model']}" for n in a.names or PEOPLE for s in ([a.sheet] if a.sheet else SHEETS)]
    with tempfile.TemporaryDirectory() as raw, ProcessPoolExecutor(a.jobs) as pool, ThreadPoolExecutor(4) as savers:
        # The browser takes the poses; as soon as one sheet's are there, the other cores draw it.
        stage, saved = subprocess.Popen(["node", str(ROOT / "tools/sprites/shoot.cjs"), raw, *jobs], stdout=subprocess.PIPE, text=True), []
        for line in stage.stdout:
            _, name, sheet = line.split()
            src = Path(raw) / f"{name}-{sheet}"
            rows = [pool.submit(row, name, str(src), n) for n in range(len(json.loads((src / "facts.json").read_text())["rows"]))]
            saved.append(savers.submit(save, name, sheet, src, rows, a.out))
        for one in saved:
            one.result()
        index(a.out)
        if stage.wait() or len(saved) < len(jobs):
            sys.exit("not every sheet could be made: see above")


if __name__ == "__main__":
    main()
