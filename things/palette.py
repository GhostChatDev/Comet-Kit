# Colours of a model as one small picture, because Godot (4.7.2) ignores colours that sit on the points and shows the thing white.
# Each colour is a square of 4 x 4 dots, so that an engine that packs pictures in blocks does not mix two. site/create/palette.js does the same for the page.
import copy
import json
import struct
import zlib

import numpy as np

import grain

BLOCK, KIND, WIDE = 4, {5121: ("u1", 255), 5123: ("<u2", 65535), 5126: ("<f4", 1)}, {"VEC3": 3, "VEC4": 4}


def png(dots):
    high, wide, _ = dots.shape
    lines = b"".join(b"\0" + row.tobytes() for row in dots)
    part = lambda name, data: struct.pack(">I", len(data)) + name + data + struct.pack(">I", zlib.crc32(name + data))
    return b"\x89PNG\r\n\x1a\n" + part(b"IHDR", struct.pack(">IIBBBBB", wide, high, 8, 2, 0, 0, 0)) + part(b"IDAT", zlib.compress(lines, 9)) + part(b"IEND", b"")


def colours(book, binary, at):
    a = book["accessors"][at]
    view, (kind, top), wide = book["bufferViews"][a["bufferView"]], KIND[a["componentType"]], WIDE[a["type"]]
    step, start = view.get("byteStride", wide * np.dtype(kind).itemsize), view.get("byteOffset", 0) + a.get("byteOffset", 0)
    v = np.lib.stride_tricks.as_strided(np.frombuffer(binary, kind, offset=start, count=1), (a["count"], wide), (step, np.dtype(kind).itemsize))[:, :3].astype(float) / top
    v = np.clip(np.where(v <= 0.0031308, v * 12.92, 1.055 * np.maximum(v, 1e-9) ** (1 / 2.4) - 0.055), 0, 1)
    return np.floor(v * 255 + 0.5).astype(int) @ (65536, 256, 1)


def into_picture(path):
    """Changes the GLB at `path`. Pieces that already have a picture, a grain, get one paint for each colour (grain.py)."""
    with open(path, "rb") as file:
        data = file.read()
    long = struct.unpack("<I", data[12:16])[0]
    book, binary, todo = json.loads(data[20:20 + long]), bytearray(data[28 + long:]), []
    for mesh in book["meshes"]:
        for part in mesh["primitives"]:
            at, paint = part["attributes"].get("COLOR_0"), book["materials"][part["material"]]
            if at is None or "baseColorTexture" in paint.get("pbrMetallicRoughness", {}):
                continue
            if paint["name"].startswith("glow"):
                del part["attributes"]["COLOR_0"]
            else:
                todo.append((part, colours(book, binary, at)))
    def add(raw, **more):
        binary.extend(b"\0" * (-len(binary) % 4))
        book["bufferViews"].append({"buffer": 0, "byteOffset": len(binary), "byteLength": len(raw), **more})
        binary.extend(raw)
        return len(book["bufferViews"]) - 1

    grain.paints(book, binary, lambda at: colours(book, binary, at), add)
    if todo:
        found = np.unique(np.concatenate([c for _, c in todo]))
        side = 1
        while side * side < len(found):
            side *= 2
        dots = np.full((side * side, 3), 255, np.uint8)
        dots[:len(found)] = np.stack([found >> 16, found >> 8 & 255, found & 255], 1)
        dots = dots.reshape(side, side, 3).repeat(BLOCK, 0).repeat(BLOCK, 1)

        def push(name, one):
            book.setdefault(name, []).append(one)
            return len(book[name]) - 1

        source = push("images", {"name": "colours", "mimeType": "image/png", "bufferView": add(png(dots))})
        texture = push("textures", {"source": source, "sampler": push("samplers", {"magFilter": 9728, "minFilter": 9728, "wrapS": 33071, "wrapT": 33071})})
        painted = {}
        for part, own in todo:
            n = np.searchsorted(found, own)
            uv = (np.stack([n % side, n // side], 1) + 0.5) / side
            del part["attributes"]["COLOR_0"]
            part["attributes"]["TEXCOORD_0"] = push("accessors", {"bufferView": add(uv.astype("<f4").tobytes(), target=34962), "componentType": 5126, "count": len(n), "type": "VEC2"})
            if part["material"] not in painted:
                m = copy.deepcopy(book["materials"][part["material"]])
                m.setdefault("pbrMetallicRoughness", {"metallicFactor": 0})["baseColorTexture"] = {"index": texture}
                painted[part["material"]] = push("materials", m)
            part["material"] = painted[part["material"]]
    binary.extend(b"\0" * (-len(binary) % 4))
    book["buffers"][0]["byteLength"] = len(binary)
    text = json.dumps(book, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    with open(path, "wb") as file:
        file.write(struct.pack("<4sII", b"glTF", 2, 28 + len(text) + len(binary)) + struct.pack("<I4s", len(text), b"JSON") + text + struct.pack("<I4s", len(binary), b"BIN\0") + binary)
