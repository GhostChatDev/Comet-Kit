# What code can see for itself before anyone looks: it stands on the floor, nothing floats, and no part has a hole in its skin.
# Sizes are the recipe's own: 1 = one height of the hero.
import numpy as np

NEAR = 0.012                              # parts closer than this touch


def skin(mesh):
    """Points all over a part's surface, closer together than NEAR."""
    mesh.calc_loop_triangles()
    at = np.array([v.co for v in mesh.vertices], float)
    out = [at]
    for t in mesh.loop_triangles:
        a, b, c = at[list(t.vertices)]
        n = int(max(np.linalg.norm(b - a), np.linalg.norm(c - a), np.linalg.norm(c - b)) / (NEAR * 0.7)) + 1
        i, j = np.meshgrid(np.arange(n + 1), np.arange(n + 1))
        keep = i + j <= n
        out.append(a + (b - a) * (i[keep, None] / n) + (c - a) * (j[keep, None] / n))
    return np.concatenate(out)


def holes(mesh):
    """Edges that do not have a face on both sides."""
    times = {}
    for f in mesh.polygons:
        for key in f.edge_keys:
            times[key] = times.get(key, 0) + 1
    return sum(1 for n in times.values() if n != 2)


def run(made):
    notes, cells, low = [], [], []
    for obj, _ in made:
        spots = skin(obj.data)
        cells.append({tuple(c) for c in np.floor(spots / NEAR).astype(int)})
        low.append(float(spots[:, 2].min()))
        if holes(obj.data):
            notes.append(f'The part "{obj.name.split(".")[0]}" has a hole in it: {holes(obj.data)} open edges.')
    if min(low) > 0.01 or min(low) < -0.01:
        notes.append(f"Its lowest point is at {min(low):.2f}, not at 0: it {'floats' if min(low) > 0 else 'sinks into the floor'}.")
    wide = [{(x + i, y + j, z + k) for x, y, z in c for i in (-1, 0, 1) for j in (-1, 0, 1) for k in (-1, 0, 1)} for c in cells]
    held = {i for i, z in enumerate(low) if z <= 0.01}
    new = list(held)
    while new:
        a = new.pop()
        for b in range(len(made)):
            if b not in held and not wide[a].isdisjoint(cells[b]):
                held.add(b)
                new.append(b)
    loose = sorted({made[i][0].name.split(".")[0] for i in range(len(made)) if i not in held})
    if loose:
        notes.append(f"Nothing holds up: {', '.join(loose)}.")
    return sorted(set(notes))
