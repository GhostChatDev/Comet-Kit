"""The face, drawn dot by dot on the finished figure: level eyes, brows, nose and mouth, and how he feels in each move.
L lash, W white, D dark of the eye, I its colour, B brow, S a soft shade under the eye, M mouth, T teeth, R lower lip, . leave."""
import numpy as np

# Outer corner first; the other eye is the same, mirrored. The second row is where the eye itself sits.
NEAR = {"calm": ["BBBB.", "....B", "LLLLL", "LWDDW", ".WIIW", "..SS."], "keen": ["BBB..", "...BB", "LLLLL", "LWDDW", ".WIIW", "..SS."],
        "glad": [".BBB.", "B...B", ".....", ".LLL.", "L...L", "....."], "shut": ["BBBB.", "....B", ".....", ".....", "LLLLL", ".SS.."], "hurt": ["..BBB", "BB...", ".....", "LL...", "..LLL", "LL..."]}
FAR = {"calm": ["BBB", "...", "LLL", "WDD", "WII", ".S."], "keen": ["BB.", "..B", "LLL", "WDD", "WII", ".S."],
       "glad": ["BBB", "...", "...", ".L.", "L.L", "..."], "shut": ["BBB", "...", "...", "...", "LLL", ".S."], "hurt": [".BB", "B..", "...", "LL.", ".LL", "LL."]}
SIDE = {"calm": ["BBB", "...", "LLL", "WDD", "WII", "..."], "keen": ["BB.", "..B", "LLL", "WDD", "WII", "..."],
        "glad": ["BBB", "...", "...", ".L.", "L.L", "..."], "shut": ["BBB", "...", "...", "...", "LLL", ".S."], "hurt": [".BB", "B..", "...", "LL.", ".LL", "LL."]}
MOUTH = {"calm": ["MMMMM", ".RRR."], "keen": ["MMMM.", ".RR.."], "glad": ["MTTTM", "MMMMM", ".RRR."], "hurt": [".MMM.", "MTTTM", ".MMM."]}
MOUTH_SIDE = {"calm": ["MMM", ".RR"], "keen": ["MMM", ".R."], "glad": ["MTT", "MMM", ".RR"], "hurt": [".MM", "MMM", ".MM"]}
FEELS = {"strike": "keen", "action": "keen", "run": "keen", "jump": "keen", "hurt": "hurt", "fall": "hurt", "cheer": "glad", "blink": "shut"}
WHITE, LASH, DARK = (240, 234, 226), (34, 20, 26), (30, 20, 28)


def near(a, b, k):
    return tuple(int(round(x + (y - x) * k)) for x, y in zip(a, b))


def put(a, what, depth, face, clip, facts, tones, who):
    """`face` is what the stage says of the head in this picture; `who`: its line in people.json."""
    names = [c["name"] for c in facts["colours"]]
    skins = {i for i, n in enumerate(names) if n.startswith(("skin", "socket", "earIn", "lip"))}
    main = next(i for i, c in enumerate(facts["colours"]) if c["rgb"] == facts["palette"]["skin"])
    skin, shade = (tuple((tones[main, s] * 255).round().astype(int)) for s in (3, 1))
    hair = facts["palette"].get("brow") or facts["palette"].get("hair") or DARK
    brow = near(hair, LASH, .35) if sum(hair) < 480 else near(hair, shade, .25)
    lip = near(facts["palette"].get("lip", shade), (120, 40, 44), .35)
    ink = {"L": LASH, "D": DARK, "W": WHITE, "I": tuple(who.get("iris", (104, 66, 44))), "B": brow, "S": near(skin, shade, .5),
           "M": near(lip, DARK, .4), "R": near(lip, skin, .35), "T": (236, 226, 214)}
    yaw, side = face["yaw"], abs(face["yaw"])
    if side > 108:
        return a  # seen from behind
    a, (h, w) = a.copy(), what.shape
    free = lambda x, y, z: 0 <= x < w and 0 <= y < h and what[y, x] in skins and abs(depth[y, x] - 0) < 90 and depth[y, x] > z - .16

    def stamp(rows, x, y, z, flip, clean=True):
        rows = [r[::-1] if flip else r for r in rows]
        if clean:  # plain skin first, so nothing of the model's own socket shows between the dots
            for j in range(2, len(rows)):
                for i in range(len(rows[0])):
                    if free(x + i, y + j, z):
                        a[y + j, x + i, :3] = skin
        for j, row in enumerate(rows):
            for i, c in enumerate(row):
                if c != "." and free(x + i, y + j, z):
                    a[y + j, x + i, :3] = ink[c]

    metres = lambda p: p[2] * facts["metres"]
    eyes, feel = face["eyes"], FEELS.get(clip, "calm")
    if face["up"] < .72:  # lying or thrown back: two closed eyes where the head has them
        for e in eyes:
            x, y = int(round(e[0])), int(round(e[1]))
            if side < 80 or face["ahead"][1] > .5:
                for i in (-1, 0, 1):
                    if free(x + i, y, metres(e)):
                        a[y, x + i, :3] = LASH
        return a
    level = int(round((eyes[0][1] + eyes[1][1]) / 2)) if side < 65 else int(round(eyes[0 if yaw < 0 else 1][1]))
    top = level - 3  # the brow's row
    spots = []
    for e, left in zip(eyes, (True, False)):  # the model's own left eye stands on the right of the picture
        if side > 65:
            if left == (yaw > 0):
                continue  # turned away
            # In profile the eye lies just behind the bridge of the nose, on the last skin of its row.
            on = [x for x in range(w) if free(x, level, metres(e)) and abs(x - e[0]) < 9]
            if not on:
                continue
            x = max(on) - 4 if yaw > 0 else min(on) + 2
            stamp(SIDE[feel], x, top, metres(e), yaw < 0); spots.append((x, 3))
        else:
            far = side > 25 and left == (yaw > 0)
            rows = (FAR if far else NEAR)[feel]; wide = len(rows[0]); x = int(round(e[0] - wide / 2 + (0 if side < 25 else .5)))
            stamp(rows, x, top, metres(e), left); spots.append((x, wide))
    # Nose: a small shade on its cool side; mouth below it, unless a beard covers it.
    if side < 65:
        x, y = int(round(face["nose"][0])), int(round(face["nose"][1]))
        for i, j in ((1, 0), (0, 1), (1, 1)) if yaw > -25 else ((-1, 0), (0, 1), (-1, 1)):
            if free(x + i, y + j, metres(face["nose"])):
                a[y + j, x + i, :3] = near(skin, shade, .75)
    shape = (MOUTH if side < 40 else MOUTH_SIDE)["calm" if feel == "shut" else feel]; x, y = face["mouth"][:2]
    x = int(round(x - len(shape[0]) / 2 + (0 if side < 40 else -np.sign(yaw) * (1 if side < 65 else 2.5))))
    if free(x + 1, int(round(y)), metres(face["mouth"])) and free(x + len(shape[0]) - 2, int(round(y)), metres(face["mouth"])):
        stamp(shape, x, int(round(y)), metres(face["mouth"]), yaw < 0 and side >= 40, clean=False)
    if who.get("glasses") and spots:
        frame = tuple(who["glasses"])
        for x, wide in spots:
            for i in range(-1, wide + 1):
                for j in range(level - 2, level + 3):
                    if (i in (-1, wide) or j in (level - 2, level + 2)) and 0 <= x + i < w and what[j, x + i] >= 0 and depth[j, x + i] < 90:
                        a[j, x + i, :3] = frame
        if len(spots) == 2:
            (x1, w1), (x2, _) = sorted(spots)
            a[level - 1, x1 + w1 + 1:x2 - 1, :3] = frame
    return a
