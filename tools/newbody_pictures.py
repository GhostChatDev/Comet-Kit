"""Sizes the pictures that tools/newbody_make.mjs took out of the free files (CC0).

Run after it: blender-python tools/newbody_pictures.py
"""
import subprocess

import bpy
import numpy as np

RAW, OUT = '/tmp/mh/pictures/', 'site/assets/people/'


def load(name):
    import glob
    return bpy.data.images.load(glob.glob(f'{RAW}{name}.*')[0])


def save(image, name, size, kind='JPEG'):
    image.scale(size, size)
    image.filepath_raw, image.file_format = OUT + name, kind
    bpy.context.scene.render.image_settings.quality = 80
    image.save(quality=80)


save(load('skin'), 'body-skin.jpg', 1024)
save(load('eye'), 'body-eye.jpg', 256)
for colour, tint in (('brown', (1.0, 0.55, 0.3)), ('green', (0.55, 0.72, 0.45)), ('blue', (0.5, 0.75, 1.15))):
    image = load('iris')
    px = list(image.pixels)
    for i in range(0, len(px), 4):
        r, g, b = px[i:i + 3]
        grey = (r + g + b) / 3
        if 0.12 < grey < 0.92:  # the ring, not the pupil or the white
            px[i:i + 3] = [min(1.0, grey * t * 1.1) for t in tint]
    image.pixels = px
    save(image, f'body-iris-{colour}.jpg', 256)
for name in ('brow', 'lash'):
    save(load(name), f'body-{name}.png', 256, 'PNG')
for name in ('hair-tail', 'hair-bob', 'hair-crop'):
    save(load(name), f'body-{name}.png', 512, 'PNG')
for name in ('jacket', 'tshirt', 'jeans'):  # boots and hoodie: tools/newbody_surface.py
    image = load(name)
    if name == 'jacket':  # black paint where its makers saw nobody look: it showed beside the lapels
        px = np.array(image.pixels[:]).reshape(-1, 4)
        px[:, :3] = np.maximum(px[:, :3], 0.62)
        image.pixels = px.ravel()
    save(image, f'body-{name}.jpg', 512)
for name in ('skin', 'jacket', 'tshirt', 'jeans'):  # surface detail
    save(load(f'{name}-normal'), f'body-{name}-normal.jpg', 512)
# Godot could not read these JPEGs as Blender writes them: Pillow saves them again.
subprocess.run(['python3', '-c', 'import glob; from PIL import Image\n'
                f'for f in glob.glob("{OUT}body-*.jpg"): Image.open(f).convert("RGB").save(f, quality=82)'], check=True)
print('pictures written')
