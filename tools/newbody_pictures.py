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


made = []


def save(image, name, size, kind='JPEG'):
    made.append(OUT + name)
    image.scale(size, size)
    image.filepath_raw, image.file_format = OUT + name, kind
    bpy.context.scene.render.image_settings.quality = 80
    image.save(quality=80)


save(load('skin'), 'body-skin.jpg', 1024)
save(load('eye'), 'body-eye.jpg', 256)
# The free iris is a light grey: green and blue are laid over it. Brown eyes are dark, with lighter
# threads that never turn white: every grey gets its own brown, from the hollows to the threads.
IRISES, RIM = ((0.7065, 0.2953), (0.2933, 0.7011)), 0.126  # where the two lie in the free pictures, and how far they reach
GREYS = (0.0, 0.12, 0.45, 0.8, 1.0)
BROWNS = ((0.0, 0.0, 0.0), (0.08, 0.048, 0.032), (0.185, 0.118, 0.074), (0.325, 0.217, 0.138), (0.44, 0.31, 0.2))


def brown(px):
    grey = px[:, :3].mean(1)
    return np.stack([np.interp(grey, GREYS, [c[k] for c in BROWNS]) for k in range(3)], 1)


# The eyeball's own picture has a light iris too, and its rim shows round the brown one.
image = load('eye')
px = np.array(image.pixels[:]).reshape(-1, 4)
wide, high = image.size
x, y = np.tile((np.arange(wide) + 0.5) / wide, high), 1 - np.repeat((np.arange(high) + 0.5) / high, wide)
far = np.minimum(np.hypot(x - IRISES[0][0], y - IRISES[0][1]), np.hypot(x - IRISES[1][0], y - IRISES[1][1]))
inside = np.clip((RIM - far) / 0.006, 0, 1)[:, None]
px[:, :3] = px[:, :3] * (1 - inside) + brown(px) * inside
image.pixels = px.ravel()
save(image, 'body-eye-brown.jpg', 256)
for colour, tint in (('brown', None), ('green', (0.55, 0.72, 0.45)), ('blue', (0.5, 0.75, 1.15))):
    image = load('iris')
    px = np.array(image.pixels[:]).reshape(-1, 4)
    grey = px[:, :3].mean(1)
    if tint:
        ring = (grey > 0.12) & (grey < 0.92)  # not the pupil or the white
        px[ring, :3] = np.minimum(1, grey[ring, None] * np.array(tint) * 1.1)
    else:
        px[:, :3] = brown(px)
    image.pixels = px.ravel()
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
# Godot could not read these JPEGs as Blender writes them: Pillow saves them again. Only these: the
# pictures of newbody_scarf.py and newbody_surface.py would lose a little each time.
subprocess.run(['python3', '-c', 'import sys; from PIL import Image\n'
                'for f in sys.argv[1:]: Image.open(f).convert("RGB").save(f, quality=82)', *(f for f in made if f.endswith('.jpg'))], check=True)
print('pictures written')
