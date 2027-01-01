"""Facts from the stage -> pixel art. Each colour of a person has a drawn ladder of tones, from cool shade to warm
light, and every dot takes one step of it: nothing is guessed from a picture, so nothing speckles or flickers."""
import numpy as np
from PIL import Image

from tools.paint_to_pixel import back, lab, neighbours

# How each step differs from the plain colour: lightness (times), and a push towards green-red and blue-yellow.
LADDER = [(.42, .006, -.030), (.60, .004, -.026), (.79, .002, -.014), (1.0, 0, 0), (1.10, .002, .014), (1.21, -.002, .020)]
SKIN = [(.50, .018, -.004), (.69, .020, .000), (.85, .014, .006), (1.0, 0, 0), (1.07, -.002, .006), (1.12, -.004, .006)]
STEPS = np.array([.25, .535, .58, .86, .965])  # light at which the next step begins: shade, body and light are large, the steps between them narrow
LINE = len(LADDER)                             # one more tone: the line round and inside the figure
FINGER = 252                                   # the stage's number for a finger: its thin lines are meant
BEHIND = .045                                  # metres: a jump in depth that gets a line


def ramps(colours):
    """[(name, rgb)] -> tones [colour, step, rgb 0..1]; the last step is the line."""
    out = np.zeros((len(colours), LINE + 1, 3))
    for i, (name, rgb) in enumerate(colours):
        base = lab(np.array(rgb) / 255)
        for s, (light, a, b) in enumerate(SKIN if name.startswith("skin") else LADDER):
            # Very light cloth has no room above, very dark cloth none below: the ladder is squeezed to fit.
            l = base[0] * light if light <= 1 else min(base[0] + (light - 1) * .62, .985)
            if light < 1 and base[0] > .8:
                l = base[0] * (light + (1 - light) * .22)
            if base[0] < .4:
                l = base[0] + (light - 1) * (.16 if light < 1 else .42)
            hold = 1 if light >= 1 else .8 + .2 * light  # shade is a little less loud
            out[i, s] = back(np.array([l, base[1] * hold + a, base[2] * hold + b]))
        out[i, LINE] = back(np.array([.13 + base[0] * .13, base[1] * .42 + .008, base[2] * .42 - .006]))
    return fewer(out)


def fewer(tones, most=54):
    """Tones that look alike become one, until `most` are left; with the dots of the face a person stays under 64."""
    flat = tones.reshape(-1, 3); seen = lab(flat) * np.array([1, 4.5, 4.5]); own = np.arange(len(flat))
    apart = np.sqrt(((seen[:, None] - seen[None]) ** 2).sum(2)); apart[np.tril_indices(len(flat))] = 9
    for i in apart.argsort(axis=None):
        if len(np.unique(own)) <= most:
            break
        a, b = np.unravel_index(i, apart.shape)
        own[own == own[b]] = own[a]
    return flat[own].reshape(tones.shape)


def cells(a, k):
    h, w = a.shape[0] // k, a.shape[1] // k
    return a[:h * k, :w * k].reshape(h, k, w, k, -1).transpose(0, 2, 1, 3, 4).reshape(h, w, k * k, -1)


def read(path, facts):
    """The stage's picture -> per dot: colour number (-1 none), light, openness, depth in metres, whether it is a finger."""
    a = np.asarray(Image.open(path).convert("RGBA"))
    half, k, count = a.shape[1] // 2, facts["fine"], len(facts["colours"])
    # Only the part with the figure is worked on.
    rows, columns = np.where(a[:, :half, 3].any(1))[0], np.where(a[:, :half, 3].any(0))[0]
    y0, y1, x0, x1 = max(rows[0] // k - 3, 0), min(rows[-1] // k + 4, facts["h"]), max(columns[0] // k - 3, 0), min(columns[-1] // k + 4, facts["w"])
    part = np.s_[y0 * k:y1 * k, x0 * k:x1 * k]
    left, right = (cells(v[part].astype(np.float32), k) for v in (a[:, :half], a[:, half:]))

    def whole(v, empty):
        out = np.full((facts["h"], facts["w"]), empty, v.dtype); out[y0:y1, x0:x1] = v
        return out
    on = left[..., 3] > 0
    own = np.where(on, left[..., 0].round().astype(int) - 1, -1)
    much = np.stack([(own == i).sum(2) for i in range(count)], 2).astype(np.float32)
    # A small thing counts for more, or cords, buckles and rims are lost.
    share = much.sum((0, 1)) / max(much.sum(), 1)
    much *= np.clip((.12 / np.maximum(share, 1e-4)) ** .22, .9, 1.7)
    # A dot is filled when nearly half of it is; a cord is thinner than a dot and would break up, so a fifth will do.
    first, cord = much.argmax(2), np.array([c["name"] == "cord" for c in facts["colours"]] + [False])
    what = np.where(on.mean(2) >= np.where(cord[first], .2, .45), first, -1)
    mine = (own == what[..., None]) & on
    n = np.maximum(mine.sum(2), 1)
    mean = lambda v: (v * mine).sum(2) / n
    depth = (right[..., 0].round() + right[..., 1] / 255) / 255 * facts["metres"]
    finger = mean(right[..., 2] == FINGER + 1) > .5
    return whole(what, -1), whole(mean(left[..., 1]) / 255, 0), whole(mean(left[..., 2]) / 255, 0), whole(np.where(what >= 0, mean(depth), 99), 99), whole(finger, False)


def place(path, facts, what):
    """Where on the person every dot is (the number in facts["places"]; fingers are on the arms), -1 where nothing is."""
    a = np.asarray(Image.open(path).convert("RGBA")); half = a.shape[1] // 2
    on = a[:, :half, 3].reshape(-1) > 0
    spot = np.where(on, a[:, half:, 2].reshape(-1).astype(int) - 1, -1)
    spot[spot == FINGER] = facts["places"].index("arms")
    own = np.where(on, a[:, :half, 0].reshape(-1).astype(int) - 1, -1)
    spot, own = (cells(v.reshape(a.shape[0], half, 1), facts["fine"])[..., 0] for v in (spot, own))
    mine = own == what[..., None]  # only the spots that gave the dot its colour have a say
    votes = np.stack([((spot == i) & mine).sum(2) for i in range(len(facts["places"]))])
    return np.where(what >= 0, votes.argmax(0), -1)


def owners(what, spot, count):
    """Colour and place of every dot as one number, the outline too, which belongs to what it goes round. -1: nobody's."""
    own = np.where(what >= 0, what * count + spot, -1)
    beside = neighbours(own, -1)
    first = np.take_along_axis(beside, (beside >= 0).argmax(0)[None], 0)[0]
    return np.where(own >= 0, own, first)


def soften(v, what, times=1):
    """The mean with the four beside it that have the same colour: form stays, noise goes."""
    for _ in range(times):
        near, same = neighbours(v, 0), neighbours(what, -9) == what
        v = (v * 2 + (near * same).sum(0)) / (2 + same.sum(0))
    return v


def tidy(step, what, turns=4):
    """No lonely tones: a dot with fewer than two like it around takes the tone most of its own colour has there."""
    ring = [(-1, -1), (-1, 0), (-1, 1), (0, -1), (0, 1), (1, -1), (1, 0), (1, 1)]
    for _ in range(turns):
        s, w = np.pad(step, 1, constant_values=-9), np.pad(what, 1, constant_values=-9)
        near = np.stack([np.where(w[1 + y:w.shape[0] - 1 + y, 1 + x:w.shape[1] - 1 + x] == what, s[1 + y:s.shape[0] - 1 + y, 1 + x:s.shape[1] - 1 + x], -9) for y, x in ring])
        votes = np.stack([(near == i).sum(0) for i in range(LINE)])
        lonely = (what >= 0) & ((near == step).sum(0) < 3) & (votes.max(0) >= 3)
        if not lonely.any():
            break
        step = np.where(lonely, votes.argmax(0), step)
    return step


def patches(kind, corners=False):
    """Numbers every patch of equal `kind` (-1: nothing): first whole runs along a row, then the runs that touch. -1 where there is nothing."""
    h, w = kind.shape
    fresh = np.ones((h, w), bool); fresh[:, 1:] = kind[:, 1:] != kind[:, :-1]
    run = np.cumsum(fresh).reshape(h, w) - 1
    pairs = [(run[:-1], run[1:], kind[:-1] == kind[1:])]
    if corners:
        pairs += [(run[:-1, :-1], run[1:, 1:], kind[:-1, :-1] == kind[1:, 1:]), (run[:-1, 1:], run[1:, :-1], kind[:-1, 1:] == kind[1:, :-1])]
    first = list(range(int(run[-1, -1]) + 1))

    def root(a):
        while first[a] != a:
            first[a] = first[first[a]]; a = first[a]
        return a
    solid = kind.reshape(-1)[fresh.reshape(-1)] >= 0
    for a, b, same in pairs:
        both = np.unique(a[same].astype(np.int64) * len(first) + b[same])
        for a, b in zip((both // len(first)).tolist(), (both % len(first)).tolist()):
            if solid[a]:
                a, b = root(a), root(b); first[max(a, b)] = min(a, b)
    return np.where(kind >= 0, np.array([root(a) for a in range(len(first))])[run], -1)


def places(number):
    """Where the dots of every patch lie, patch by patch in the order one reads."""
    flat = number.reshape(-1); order = np.argsort(flat, kind="stable"); order = order[np.searchsorted(flat[order], 0):]
    return [np.unravel_index(part, number.shape) for part in np.split(order, np.flatnonzero(np.diff(flat[order])) + 1) if len(part)]


def groups(dots):
    """The dots that hang together, as lists of places."""
    for y, x in places(patches(np.where(dots, 0, -1), True)):
        yield list(zip(y.tolist(), x.tolist()))


def seams(line, empty, small=7):
    """A few dots of line on their own inside the figure are a seam between two pieces, not an edge: away with them."""
    line = line.copy()
    for group in groups(line):
        if len(group) <= small and not any(empty[max(y - 1, 0):y + 2, max(x - 1, 0):x + 2].any() for y, x in group):
            for y, x in group:
                line[y, x] = False
    return line


def calm(step, what, keep, small=34):
    """No crumbs of shade: a patch of a tone with fewer than `small` dots takes the tone that lies round it most."""
    step, free = step.copy(), (what >= 0) & ~keep
    s, k = np.pad(step, 1), np.pad(np.where(free, what, -1), 1, constant_values=-1)
    for y, x in places(patches(np.where(free, what * 16 + step, -1))):
        if len(y) >= small:
            continue
        rim = [s[c, d] for a, b in zip((y + 1).tolist(), (x + 1).tolist()) for c, d in ((a - 1, b), (a + 1, b), (a, b - 1), (a, b + 1)) if k[c, d] == k[a, b] and s[c, d] != s[a, b]]
        if len(rim) > len(y) ** .5:
            s[y + 1, x + 1] = np.bincount(rim).argmax()
    return s[1:-1, 1:-1]


def draw(path, facts, tones):
    """One picture as RGBA dots, and the depth map the face needs."""
    whole = read(path, facts)
    # The empty space round the figure needs no work.
    rows, columns = np.where((whole[0] >= 0).any(1))[0], np.where((whole[0] >= 0).any(0))[0]
    y0, x0 = max(rows[0] - 3, 0), max(columns[0] - 3, 0)
    part = np.s_[y0:rows[-1] + 4, x0:columns[-1] + 4]
    what, light, open_, depth, finger = (v[part] for v in whole)
    for group in groups(what >= 0):  # a star of the robe seen past its edge floats in the air: away with it
        if len(group) < 30 and not any(facts["colours"][what[y, x]]["name"] == "yolk" for y, x in group):  # an egg in the air is small, but meant
            what[tuple(zip(*group))] = -1
    on = what >= 0
    level = np.where(finger, light, soften(light, what, 7)) * (.62 + .38 * np.clip((soften(open_, what, 5) - .25) / .5, 0, 1))
    # Towards the ground it rests a little, towards the head it lifts.
    high = (facts["ground"] - y0 - np.arange(what.shape[0])) / 192
    level = level + np.clip(high - .45, -.45, .5)[:, None] * .07
    step = np.searchsorted(STEPS, level)
    step = np.where(finger, step, tidy(step, what))
    # A line falls on whatever lies behind an edge, and a soft shade under whatever hangs over it.
    d = np.pad(depth, 1, constant_values=99)
    sides = np.stack([d[:-2, 1:-1], d[2:, 1:-1], d[1:-1, :-2], d[1:-1, 2:]])
    line = on & ((depth - sides) > BEHIND).any(0)
    line = seams(line, ~on)
    above = np.full_like(depth, 99); above[2:] = depth[:-2]
    step = np.where(on & ~line & (depth - above > BEHIND * .6) & (above < 90), np.maximum(step - 1, 0), step)
    step = calm(step, what, line | finger)
    # Where a form lies on its own colour, the line is that colour's deep shade; black is for the edge between two things.
    nearer = np.stack([np.roll(what, s, a) for s, a in ((1, 0), (-1, 0), (1, 1), (-1, 1))])
    closer = (depth - sides) > BEHIND
    own = line & ((nearer == what) & closer).any(0) & ~(closer & (nearer != what)).any(0)
    step = np.where(line, np.where(own, 0, LINE), step)
    out = np.zeros((*what.shape, 4), np.uint8)
    out[on, :3] = (tones[what[on], step[on]] * 255).round()
    out[on, 3] = 255
    beside = neighbours(what, -1)
    edge = ~on & (beside >= 0).any(0)
    first = np.take_along_axis(beside, (beside >= 0).argmax(0)[None], 0)[0]
    # The line is thin and coloured where the light falls, dark in the shade: below and to the right of a form.
    lit = (beside[1] >= 0) | (beside[3] >= 0)
    shade = (beside[0] >= 0) | (beside[2] >= 0)
    weight = np.where(lit & ~shade, 0, LINE)
    out[edge, :3] = (tones[first[edge], weight[edge]] * 255).round()
    out[edge, 3] = 255
    full = np.zeros((*whole[0].shape, 4), np.uint8)
    full[part] = out
    return full, whole[0], whole[3]
