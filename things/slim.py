# Makes a model file smaller without changing what is seen: colours in two bytes a channel, short point numbers
# where they reach, and no picture places on parts that carry no picture. Only what glTF itself allows.
import json
import struct

import numpy as np

KIND = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
WIDE = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}


def slim(path):
    with open(path, "rb") as file:
        data = file.read()
    long = struct.unpack("<I", data[12:16])[0]
    book, binary = json.loads(data[20:20 + long]), data[28 + long:]
    views = book["bufferViews"]

    def numbers(a):
        view, kind, wide = views[a["bufferView"]], KIND[a["componentType"]], WIDE[a["type"]]
        start, one = view.get("byteOffset", 0) + a.get("byteOffset", 0), kind().itemsize * wide
        step = view.get("byteStride") or one
        raw = b"".join(binary[start + i * step:start + i * step + one] for i in range(a["count"])) if step != one else binary[start:start + one * a["count"]]
        return np.frombuffer(raw, kind).reshape(a["count"], wide)

    held = [numbers(a) for a in book["accessors"]]
    for mesh in book["meshes"]:
        for part in mesh["primitives"]:
            has = part["attributes"]
            paint = book.get("materials", [])[part["material"]] if "material" in part else {}
            if "baseColorTexture" not in paint.get("pbrMetallicRoughness", {}):
                has.pop("TEXCOORD_0", None)
            if "COLOR_0" in has:
                at = has["COLOR_0"]
                a, got = book["accessors"][at], held[at]
                if got.dtype == np.float32:
                    full = np.ones((len(got), 4), np.float32)
                    full[:, :got.shape[1]] = got
                    held[at] = np.round(np.clip(full, 0, 1) * 65535).astype(np.uint16)
                    a.update(componentType=5123, type="VEC4", normalized=True)
                    a.pop("min", None), a.pop("max", None)
            if "indices" in part:
                at = part["indices"]
                if held[at].dtype == np.uint32 and held[at].max() < 65535:
                    held[at] = held[at].astype(np.uint16)
                    book["accessors"][at]["componentType"] = 5123

    parts = [p for m in book["meshes"] for p in m["primitives"]]
    samplers = [s for move in book.get("animations", []) for s in move["samplers"]]
    used = {i for p in parts for i in list(p["attributes"].values()) + [p.get("indices")]}
    used |= {s[k] for s in samplers for k in ("input", "output")} | {s.get("inverseBindMatrices") for s in book.get("skins", [])}
    used.discard(None)
    out, new_views, place = bytearray(), [], {}

    def put(raw, more):
        out.extend(b"\0" * (-len(out) % 4))
        new_views.append({"buffer": 0, "byteOffset": len(out), "byteLength": len(raw), **more})
        out.extend(raw)
        return len(new_views) - 1

    accessors = []
    for i in sorted(used):
        a = {k: v for k, v in book["accessors"][i].items() if k != "byteOffset"}
        target = views[a["bufferView"]].get("target")
        a["bufferView"] = put(held[i].tobytes(), {"target": target} if target else {})
        place[i] = len(accessors)
        accessors.append(a)
    for picture in book.get("images", []):
        view = views[picture["bufferView"]]
        picture["bufferView"] = put(binary[view.get("byteOffset", 0):view.get("byteOffset", 0) + view["byteLength"]], {})
    for p in parts:
        p["attributes"] = {k: place[v] for k, v in p["attributes"].items()}
        if "indices" in p:
            p["indices"] = place[p["indices"]]
    for s in samplers:
        s["input"], s["output"] = place[s["input"]], place[s["output"]]
    for s in book.get("skins", []):
        if "inverseBindMatrices" in s:
            s["inverseBindMatrices"] = place[s["inverseBindMatrices"]]
    out.extend(b"\0" * (-len(out) % 4))
    book.update(accessors=accessors, bufferViews=new_views, buffers=[{"byteLength": len(out)}])
    text = json.dumps(book, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    with open(path, "wb") as file:
        file.write(struct.pack("<4sII", b"glTF", 2, 28 + len(text) + len(out)) + struct.pack("<I4s", len(text), b"JSON") + text
                   + struct.pack("<I4s", len(out), b"BIN\0") + bytes(out))
