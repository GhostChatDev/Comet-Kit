INK, WHITE, BROW = (28, 16, 24), (238, 228, 222), (66, 36, 28)
# L lid, W white, D dark of the eye, B brow. The same shape on every face.
NEAR = ['BBBBB', '.....', 'LLLL.', 'WDDW.', '.DD..']
FAR = ['BBB', '...', 'LLL', 'DDW', 'DD.']


def eyes(im, mark, step, skin, key):
    a = np.array(im); H, W = a.shape[:2]
    spots = [(e['at'][0] / step, e['at'][1] / step, e) for e in mark['eyes']]
    if not spots:
        return im  # seen from behind
    level = int(round(sum(y for _, y, _ in spots) / len(spots)))
    for x, _, one in sorted(spots, key=lambda s: s[0]):
        x = int(round(x)); far = one['far']; i = 0 if len(spots) < 2 or x == min(int(round(s[0])) for s in spots) else 1
        if not (6 < x < W - 6 and 6 < level < H - 6):
            continue
        near = a[level - 1:level + 5, x - 3:x + 4].reshape(-1, 4)
        like = near[(near[:, 3] > 0) & (np.sqrt(((near[:, :3].astype(float) - skin[:3]) ** 2).sum(1)) < 95)]
        if len(like) < 6:
            continue  # the face is turned away or covered
        tone = np.unique(like, axis=0, return_counts=True); tone = tone[0][tone[1].argmax()]
        rows = FAR if far else NEAR
        left = x - (1 if far else 2)
        # clean skin where the eye goes, then the eye itself; never outside the figure
        for dy in range(-1, 4):
            for dx in range(-1, len(rows[0]) + 1):
                yy, xx = level + dy, left + dx
                if a[yy, xx, 3] and np.sqrt(((a[yy, xx, :3].astype(float) - skin[:3]) ** 2).sum()) < 130:
                    a[yy, xx] = tone
        mirrored = [r if i == 0 else r[::-1] for r in rows]
        for j, row in enumerate(mirrored):
            for dx, c in enumerate(row):
                yy, xx = level - 2 + j, left + dx
                if c != '.' and a[yy, xx, 3]:
                    a[yy, xx, :3] = {'L': INK, 'D': INK, 'W': WHITE, 'B': BROW}[c]
        if key == 'doctor':
            x0, x1, y0, y1 = left - 1, left + len(rows[0]), level - 1, level + 3
            for xx in range(x0, x1 + 1):
                for yy in (y0, y1):
                    if a[yy, xx, 3]: a[yy, xx, :3] = (168, 176, 196)
            for yy in range(y0, y1 + 1):
                for xx in (x0, x1):
                    if a[yy, xx, 3]: a[yy, xx, :3] = (168, 176, 196)
    return Image.fromarray(a)
