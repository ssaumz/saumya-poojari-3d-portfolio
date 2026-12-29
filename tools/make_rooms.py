"""Builds public/textures/rooms.webp: 32 photographed rooms, each as seen from its window.

Every lit window of a tower shows one of them (see src/facade.js). The top two rows are homes, the bottom two offices and
public rooms. The pictures are CC0 panoramas from polyhaven.com, taken from the middle of each room and turned to face away from
its brightest window. Download the tonemapped JPG of every name below into one folder, then:

    python tools/make_rooms.py FOLDER
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
OUT = Path(__file__).resolve().parent.parent / 'public' / 'textures'
CELL, HALF = 128, 48  # pixels per room, half the angle of view in degrees. The shader needs the same angle
HOMES = [('anniversary_lounge', 135), ('anniversary_lounge', 205), ('cayley_interior', 262), ('combination_room', 262), ('comfy_cafe', 100), ('fireplace', 125), ('hotel_room', 165), ('hotel_room', 285),
         ('kiara_interior', 180), ('lebombo', 200), ('lythwood_lounge', 200), ('lythwood_lounge', 265), ('lythwood_room', 170), ('reading_room', 175), ('relax_inn_seaview_suite', 110), ('wooden_lounge', 185)]
WORK = [('newman_cafeteria', 255), ('newman_cafeteria', 0), ('photo_studio_01', 90), ('small_empty_room_3', 265), ('unfinished_office_night', 180), ('phone_shop', 95), ('phone_shop', 180), ('gym_01', 20),
        ('church_meeting_room', 150), ('colorful_studio', 190), ('colorful_studio', 330), ('newman_lobby', 90), ('hospital_room_2', 285), ('entrance_hall', 180), ('vintage_measuring_lab', 100), ('school_hall', 90)]


def view(pano, yaw):
    h, w = pano.shape[:2]
    n = CELL * 2
    t = ((np.arange(n) + .5) / n * 2 - 1) * np.tan(np.radians(HALF))
    x, y = np.meshgrid(t, -t)
    u = ((np.arctan2(x, 1) + np.radians(yaw)) / (2 * np.pi) + .5) % 1 * w
    v = (.5 - np.arctan2(y, np.hypot(x, 1)) / np.pi) * h
    return pano[np.clip(v.astype(int), 0, h - 1), np.clip(u.astype(int), 0, w - 1)].reshape(CELL, 2, CELL, 2, 3).mean((1, 3))


def lit(c, warm):
    """Evens out the exposure and gives the picture the light of an evening: lamps bright, corners dark."""
    c = (c / 255) ** 2.2
    lum = c @ np.array([.2126, .7152, .0722])
    c = lum[..., None] + (c - lum[..., None]) * .8
    c *= .3 / max(np.median(lum), .02) * np.array([1.06, 1, .9] if warm else [1, 1, .97])
    lum = np.clip(c, 0, None).mean(-1, keepdims=True)
    c = c * (lum / .3) ** .25  # a little more contrast
    c = c / (1 + np.maximum(c - .55, 0) * .7)
    return np.clip(c, 0, 1) ** (1 / 2.2) * 255


def main(folder):
    sheet, cache = np.zeros((CELL * 4, CELL * 8, 3)), {}
    for i, (name, yaw) in enumerate(HOMES + WORK):
        if name not in cache:
            im = Image.open(Path(folder) / f'{name}.jpg')
            im.draft('RGB', (2048, 1024))
            cache[name] = np.asarray(im.convert('RGB').resize((2048, 1024), Image.LANCZOS), float)
        sheet[i // 8 * CELL:, i % 8 * CELL:][:CELL, :CELL] = lit(view(cache[name], yaw), i < 16)
    im = Image.fromarray(sheet.astype(np.uint8))
    im.save(OUT / 'rooms.webp', quality=74, method=6)
    im.resize((CELL * 4, CELL * 2), Image.BOX).save(OUT / 'small' / 'rooms.webp', quality=74, method=6)


if __name__ == '__main__':
    main(sys.argv[1])
