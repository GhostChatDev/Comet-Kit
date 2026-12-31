# Frames of eight directions -> one sheet and its JSON for each person (sheet_sprite.gd: play_row(view, clip)).
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image
sys.path.insert(0, '/home/user/Comet-Kit/tools'); import paint_to_pixel as P
exec(open('/tmp/claude-0/s/054006419411/scratchpad/w/px/eyes8.py').read())
S = Path('/tmp/claude-0/s/054006419411/scratchpad/w/px'); OUT = Path('/home/user/Comet-Kit/pixel/people/sprites')
VIEWS = ['down', 'down_left', 'left', 'up_left', 'up', 'up_right', 'right', 'down_right']; CLIPS = [('idle', 4), ('walk', 8), ('strike', 6)]
load = lambda f: np.asarray(Image.open(f).convert('RGBA')).astype(float) / 255
for k in sys.argv[1:]:
    src = S / 'g' / k; info = json.load(open(src / 'info.json'))
    names = [(v, c, i) for v in VIEWS for c, n in CLIPS for i in range(n)]
    path = lambda v, c, i: src / f'{v}_{c}{i}.png'
    first = load(path('down', 'idle', 0)); rows = np.where(first[..., 3].max(1) > .5)[0]; step = (rows[-1] - rows[0] + 1) / 192
    # one set of colours for every direction, taken from a fifth of the pictures
    colours = P.palette(np.concatenate([P.lab(p[..., :3][p[..., 3] > .9])[::37] for p in (load(path(*n)) for n in names[::5])]) * P.WEIGH, 64)
    cells = {}
    for v, c, i in names:
        im = Image.fromarray((P.one(load(path(v, c, i)), step, colours) * 255).round().astype(np.uint8))
        cells[v, c, i] = eyes(im, info[f'{v}_{c}']['marks'][i], step, info[f'{v}_{c}']['skin'], k)
    a = np.array(cells['down', 'idle', 0])[:, :, 3] > 0; low = int(np.where(a.any(1))[0].max()); mid = a.shape[1] // 2
    boxes = np.array([im.getbbox() for im in cells.values()])
    half = int(max(mid - boxes[:, 0].min(), boxes[:, 2].max() - mid)) + 2; x0, x1 = mid - half, mid + half
    y0, y1 = int(boxes[:, 1].min()) - 2, int(boxes[:, 3].max()) + 2; w, h = x1 - x0, y1 - y0
    sheet = Image.new('RGBA', (w * 8, h * len(VIEWS) * len(CLIPS))); meta = []
    for r, (v, c, n) in enumerate((v, c, n) for v in VIEWS for c, n in CLIPS):
        for i in range(n): sheet.paste(cells[v, c, i].crop((x0, y0, x1, y1)), (i * w, r * h))
        meta.append({'view': v, 'clip': c, 'y': r * h, 'frames': n, 'fps': round(n / info[f'{v}_{c}']['seconds'])})
    sheet.save(OUT / f'{k}.png', optimize=True)
    json.dump({'kind': 'pixel', 'name': k, 'cell': [w, h], 'pivot': [half, low - y0], 'tile': False, 'rows': meta}, open(OUT / f'{k}.json', 'w'))
    print(k, w, h, flush=True)
