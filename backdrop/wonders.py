# The things in a sky that make a child look up, and a moving picture of the layers.
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

import particles
from draw import H, W


def northern_lights(seed):
    """Curtains of green and violet light that meet themselves at the edges."""
    r = np.random.default_rng(seed)
    y, x = np.mgrid[0:H // 2, 0:W // 2]
    turn = x / (W // 2) * 2 * np.pi
    out = np.zeros((H // 2, W // 2, 4), np.float32)
    for colour, high, strength in (((90, 255, 180), 0.22, 110), ((170, 130, 255), 0.14, 80)):
        top = H // 2 * (high + 0.07 * np.sin(turn * 2 + r.uniform(0, 6)) + 0.03 * np.sin(turn * 5 + r.uniform(0, 6)))
        down = y - top
        curtain = np.where(down < 0, np.exp(-(down / 14) ** 2), np.exp(-down / 70))
        folds = 0.65 + 0.35 * np.sin(turn * 37 + 3 * np.sin(turn * 7 + r.uniform(0, 6)))
        a = curtain * folds * strength
        new = a / np.maximum(1, out[..., 3] + a)
        out[..., :3] += (np.array(colour) - out[..., :3]) * new[..., None]
        out[..., 3] = np.minimum(255, out[..., 3] + a)
    return Image.fromarray(out.astype(np.uint8), "RGBA").resize((W, H // 2), Image.BICUBIC).crop((0, 0, W, H))


def falling_star(seed):
    r = np.random.default_rng(seed + 9)
    sheet = Image.new("RGBA", (W, H), (255, 250, 220, 0))
    pen = ImageDraw.Draw(sheet)
    x, y = float(r.uniform(300, 1100)), float(r.uniform(90, 260))
    for i in range(40):
        pen.line((x + i * 6, y - i * 2.4, x + (i + 1) * 6, y - (i + 1) * 2.4), fill=(255, 250, 220, int(250 * (1 - i / 40))), width=max(1, 6 - i // 7))
    pen.ellipse((x - 7, y - 7, x + 7, y + 7), fill=(255, 253, 235, 255))
    return sheet


def rainbow(seed):
    x = float(np.random.default_rng(seed + 5).uniform(0.34, 0.6)) * W
    sheet = Image.new("RGBA", (W, H), (255, 255, 255, 0))
    pen = ImageDraw.Draw(sheet)
    for i, c in enumerate(((235, 90, 90), (250, 160, 70), (250, 220, 90), (120, 200, 120), (90, 170, 230), (150, 120, 210))):
        radius = 620 - i * 17
        pen.arc((x - radius, H * 0.78 - radius, x + radius, H * 0.78 + radius), 180, 360, fill=c + (110,), width=18)
    return sheet.filter(ImageFilter.GaussianBlur(3))


def scrolling(layers, path, kind, frames=64, size=(640, 360)):
    """A small moving picture: the camera walks to one side and back, every layer slides by its own speed,
    and the particles in front travel once across their sheet (or circle gently) so that the loop has no jump."""
    small = [(name, speed, picture.resize(size, Image.LANCZOS)) for name, speed, picture in layers]
    (vx, vy), made = particles.KINDS[kind][0], []
    for f in range(frames):
        turn = f / frames * 2 * np.pi
        camera = np.sin(turn) * size[0] * 0.42               # there and back
        whole = Image.new("RGBA", size)
        for name, speed, picture in small:
            dx, dy = -camera * speed, 0.0
            if name == "front" and kind in particles.FLOATS:
                dx, dy = dx + np.sin(turn * 2) * 7, np.cos(turn * 2) * 6
            elif name == "front":
                dx += np.sign(vx) * (abs(vx) >= abs(vy) / 2) * size[0] * f / frames
                dy = np.sign(vy) * (abs(vy) >= abs(vx) / 2) * size[1] * f / frames
            x, y = int(round(dx)) % size[0], int(round(dy)) % size[1]
            for ox in (x - size[0], x):
                for oy in (y - size[1], y) if name == "front" else (0,):
                    whole.alpha_composite(picture, (max(0, ox), max(0, oy)), (max(0, -ox), max(0, -oy)))
        made.append(whole.convert("RGB"))
    made[0].save(path, save_all=True, append_images=made[1:], duration=100, loop=0, quality=80)
