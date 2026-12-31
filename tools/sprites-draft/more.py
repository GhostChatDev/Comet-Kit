# The second sheet of each person: run, jump, hurt, fall, cheer. Same scale and same colours as the first.
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image
sys.path.insert(0, '/home/user/Comet-Kit/tools'); import paint_to_pixel as P
S = Path('/tmp/claude-0/s/054006419411/scratchpad/w/px'); OUT = Path('/home/user/Comet-Kit/pixel/people/sprites')
exec(open(S / 'eyes8.py').read())
VIEWS = ['down', 'down_left', 'left', 'up_left', 'up', 'up_right', 'right', 'down_right']; CLIPS = [('run', 8), ('jump', 8), ('hurt', 4), ('fall', 8), ('cheer', 8)]
load = lambda f: np.asarray(Image.open(f).convert('RGBA')).astype(float) / 255
for k in sys.argv[1:]:
    src = S / 'h' / k; info = json.load(open(src / 'info.json'))
    first = load(S / 'g' / k / 'down_idle0.png'); rows = np.where(first[..., 3].max(1) > .5)[0]; step = (rows[-1] - rows[0] + 1) / 192
    old = np.asarray(Image.open(OUT / f'{k}.png').convert('RGBA')); dots = old[old[..., 3] > 0][:, :3]
    seen, n = np.unique(dots, axis=0, return_counts=True); colours = P.lab(seen[n.argsort()[::-1][:72]] / 255) * P.WEIGH
    cells, ground = {}, None
    for v in VIEWS:
        for c, count in CLIPS:
            for i in range(count):
                mark = info[f'{v}_{c}']['marks'][i]; ground = mark['ground']
                im = Image.fromarray((P.one(load(src / f'{v}_{c}{i}.png'), step, colours) * 255).round().astype(np.uint8))
                cells[v, c, i] = eyes(im, mark, step, info[f'{v}_{c}']['skin'], k)
    gx, gy = int(round(ground[0] / step)), int(round(ground[1] / step))
    boxes = np.array([im.getbbox() for im in cells.values()])
    half = int(max(gx - boxes[:, 0].min(), boxes[:, 2].max() - gx)) + 2; x0 = gx - half
    y0, y1 = int(boxes[:, 1].min()) - 2, int(boxes[:, 3].max()) + 2; w, h = half * 2, y1 - y0
    sheet = Image.new('RGBA', (w * 8, h * 40)); meta = []
    for r, (v, c, count) in enumerate((v, c, count) for v in VIEWS for c, count in CLIPS):
        for i in range(count): sheet.paste(cells[v, c, i].crop((x0, y0, x0 + w, y1)), (i * w, r * h))
        meta.append({'view': v, 'clip': c, 'y': r * h, 'frames': count, 'fps': round(count / info[f'{v}_{c}']['seconds'])})
    sheet.save(OUT / f'{k}_more.png', optimize=True)
    json.dump({'kind': 'pixel', 'name': k, 'cell': [w, h], 'pivot': [half, gy - y0], 'tile': False, 'rows': meta}, open(OUT / f'{k}_more.json', 'w'))
    print(k, w, h, flush=True)
