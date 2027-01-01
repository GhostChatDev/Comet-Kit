# The looks with a grain (felt, crayon, paint, paper) have the grain as their picture and their colours on the points. Godot 4.7.2 does not switch those on, and
# its light renderer shows them too dark. So a file gets one paint for each colour, all with the same grain. site/create/grain.js does the same for the page.
import numpy as np

MOST, KIND = 48, {5121: "u1", 5123: "<u2", 5125: "<u4"}


def joined(left, most=MOST):
    """Joins the two closest colours until at most `most` are left. left: rows of red, green, blue, how many triangles. Gives what is left and where each colour went."""
    left, own = left.astype(float), np.arange(len(left))
    while len(left) > most:
        far = np.abs(left[:, None, :3] - left[None, :, :3]).max(2)
        far[np.tril_indices(len(left))] = np.inf
        a, b = np.unravel_index(far.argmin(), far.shape)
        both = left[a, 3] + left[b, 3]
        left[a, :3] = (left[a, :3] * left[a, 3] + left[b, :3] * left[b, 3]) / both
        left[a, 3] = both
        left = np.delete(left, b, 0)
        own = np.where(own == b, a, np.where(own > b, own - 1, own))
    return left, own


def paints(book, binary, colours, add):
    """Changes the book of a file. colours(at) gives the colours of an accessor as numbers, add(bytes, ...) a new bufferView."""
    for mesh in book["meshes"]:
        pieces = []
        for part in mesh["primitives"]:
            paint = book["materials"][part["material"]]
            body = paint.get("pbrMetallicRoughness", {})
            if "COLOR_0" not in part["attributes"] or "indices" not in part or part.get("mode", 4) != 4 or "baseColorTexture" not in body:
                pieces.append(part)
                continue
            a = book["accessors"][part["indices"]]
            start = book["bufferViews"][a["bufferView"]].get("byteOffset", 0) + a.get("byteOffset", 0)
            at = np.frombuffer(bytes(binary), KIND[a["componentType"]], a["count"], start).reshape(-1, 3)
            key = colours(part["attributes"]["COLOR_0"])
            dots = np.stack([key >> 16, key >> 8 & 255, key & 255], 1)[at]
            found, which, count = np.unique((dots.sum(1) + 1) // 3, axis=0, return_inverse=True, return_counts=True)
            left, went = joined(np.column_stack([found, count]))
            went = went[which.reshape(-1)]
            had = body.get("baseColorFactor", [1, 1, 1, 1])
            for n, one in enumerate(left):
                v = one[:3] / 255
                v = np.where(v <= 0.04045, v / 12.92, ((v + 0.055) / 1.055) ** 2.4)
                own = at[went == n].astype("<u4")
                book["accessors"].append({"bufferView": add(own.tobytes(), target=34963), "componentType": 5125, "count": int(own.size), "type": "SCALAR"})
                book["materials"].append({**paint, "name": f"{paint['name']} {n + 1}", "pbrMetallicRoughness": {**body, "baseColorFactor": [float(v[k] * had[k]) for k in range(3)] + [had[3]]}})
                pieces.append({**part, "attributes": {k: i for k, i in part["attributes"].items() if k != "COLOR_0"}, "indices": len(book["accessors"]) - 1, "material": len(book["materials"]) - 1})
        mesh["primitives"] = pieces
