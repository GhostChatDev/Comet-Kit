# What a model file can carry: the drawn looks' own light is in the colours of the points, so in the file they are "unlit" (KHR_materials_unlit),
# and a glowing thing keeps one plain colour of its own.
import json
import struct


def ready(materials):
    """Before saving: a material lit by its own points hands them over as its colour, which is what the file can hold."""
    unlit = []
    for m in materials:
        if not m.get("flat"):
            continue
        tree = m.node_tree
        shine = tree.nodes.get("Principled BSDF")
        link = shine.inputs["Emission Color"].links[0]
        tree.links.new(link.from_socket, shine.inputs["Base Color"])
        tree.links.remove(shine.inputs["Emission Color"].links[0])
        shine.inputs["Emission Strength"].default_value = 0.0
        unlit.append(m.name)
    return unlit


def back(materials, unlit):
    """After saving: as they were, so that a picture taken next is right too."""
    for m in materials:
        if m.name in unlit:
            tree = m.node_tree
            shine = tree.nodes.get("Principled BSDF")
            link = shine.inputs["Base Color"].links[0]
            tree.links.new(link.from_socket, shine.inputs["Emission Color"])
            tree.links.remove(shine.inputs["Base Color"].links[0])
            shine.inputs["Emission Strength"].default_value = 1.0


def mark(path, unlit):
    with open(path, "rb") as file:
        data = file.read()
    long = struct.unpack("<I", data[12:16])[0]
    book, rest = json.loads(data[20:20 + long]), data[20 + long:]
    for m in book.get("materials", []):
        if m["name"] in unlit:
            m.setdefault("extensions", {})["KHR_materials_unlit"] = {}
    if unlit:
        book["extensionsUsed"] = sorted(set(book.get("extensionsUsed", [])) | {"KHR_materials_unlit"})
    text = json.dumps(book, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    with open(path, "wb") as file:
        file.write(struct.pack("<4sII", b"glTF", 2, 20 + len(text) + len(rest)) + struct.pack("<I4s", len(text), b"JSON") + text + rest)
