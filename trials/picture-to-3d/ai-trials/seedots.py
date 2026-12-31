import sys, numpy as np, cv2
rows = []
for path in sys.argv[2:]:
    d = np.load(path); k = d["w"] > .3; p, c = d["p"][k], (d["c"][k] * 255).astype(np.uint8); p = (p - (p.min(0) + p.max(0)) / 2) / np.ptp(p, 0).max(); S = 460; row = []
    for turn in (0, 45, 90, 180, 270, 315):
        a = np.radians(turn); x, z = p[:, 0] * np.cos(a) - p[:, 2] * np.sin(a), p[:, 0] * np.sin(a) + p[:, 2] * np.cos(a); im = np.full((S, S, 3), (110, 92, 86), np.uint8); X, Y = (S / 2 + x * S * .92).astype(int), (S / 2 - p[:, 1] * S * .92).astype(int)
        far = np.full((S, S), -9.); 
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                o = np.argsort(z, kind="stable"); xx, yy = np.clip(X[o] + dx, 0, S - 1), np.clip(Y[o] + dy, 0, S - 1); t = np.full((S, S), -1); t[yy, xx] = o; ok = (t >= 0); zz = np.where(ok, z[t], -9); w = zz > far; im[w] = c[t[w]][:, ::-1]; far[w] = zz[w]
        row.append(im)
    rows.append(np.hstack(row))
cv2.imwrite(sys.argv[1], np.vstack(rows))
