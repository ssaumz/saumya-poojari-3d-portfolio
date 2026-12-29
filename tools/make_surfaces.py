"""Packs scanned surfaces (CC0, polyhaven.com) into the site's texture arrays. python3 tools/make_surfaces.py [cache folder]
Needs numpy, scipy and pillow. The scans are downloaded once into the cache folder and are not part of the repository.

Every layer is 512 px, tiles in both directions and is stored bottom row first. Three grey images, layers stacked from top to bottom:
  tone.webp    brightness, 0.5 on average. The colour itself comes from the vertex, so one brick scan serves red, brown and grey walls
  bump.webp    normal x on the left, normal y on the right
  traits.webp  roughness | saturation | height, side by side at half size. Saturation lets mortar stay grey between red bricks"""
import json, os, sys, tempfile, urllib.request
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree
N = 512; OUT = 'public/textures'; CACHE = sys.argv[1] if len(sys.argv) > 1 else os.path.join(tempfile.gettempdir(), 'surface-scans'); os.makedirs(CACHE, exist_ok=True)
# layer: scan, contrast of the tone (1 = as scanned), how much of the large light and dark areas to take out so the tiling does not show, uses saturation
SCANS = {0: ('painted_plaster_wall', 1.1, .85, 0), 1: ('concrete_floor_worn_001', 1.0, .8, 0), 2: ('brick_wall_001', .42, .6, 1), 3: ('sandstone_blocks_08', .9, .4, 1), 4: ('asphalt_04', 1.15, .9, 0), 5: ('large_grey_tiles', .9, .45, 1),
         6: ('snow_02', .25, .8, 0), 7: ('weathered_brown_planks', .6, .5, 1), 10: ('rough_linen', .55, .9, 0), 11: ('cobblestone_floor_08', .85, .5, 1), 12: ('pavement_03', .85, .5, 1), 13: ('white_rough_plaster', .75, .55, 1)}
GRIT = 'asphalt_01'  # finer stones, mixed into the road
LAYERS = 15
get = lambda url: urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'asset-fetch'}), timeout=60).read()
def scan(name, kind):
    key = {'diff': 'Diffuse', 'nor': 'nor_gl', 'rough': 'Rough', 'disp': 'Displacement'}[kind]
    for ext in ('jpg', 'png'):
        p = f'{CACHE}/{name}_{kind}.{ext}'
        if os.path.exists(p): break
    else:
        f = json.loads(get(f'https://api.polyhaven.com/files/{name}'))[key]['1k']; ext = 'jpg' if 'jpg' in f else 'png'; p = f'{CACHE}/{name}_{kind}.{ext}'; open(p, 'wb').write(get(f[ext]['url']))
    i = Image.open(p); a = np.asarray(i.convert('RGB') if kind in ('diff', 'nor') else i).astype(np.float32); a = a / (65535. if a.max() > 255 else 255.); a = a if a.ndim == 3 or kind not in ('diff', 'nor') else a[..., None].repeat(3, -1)
    if a.ndim == 3 and kind in ('rough', 'disp'): a = a[..., 0]
    k = a.shape[0] // N; a = a[:N * k, :N * k]; return a.reshape(N, k, N, k, *a.shape[2:]).mean((1, 3))[::-1]
wide = lambda a, s: gaussian_filter(a, s, mode='wrap')
def noise(b, seed=0, lo=1, hi=256):
    f = np.fft.fft2(np.random.RandomState(seed).randn(N, N)); k = np.hypot(*np.meshgrid(np.fft.fftfreq(N) * N, np.fft.fftfreq(N) * N)); k[0, 0] = 1; a = np.real(np.fft.ifft2(f * k ** (-b / 2.) * (k >= lo) * (k <= hi))); return ((a - a.mean()) / a.std()).astype(np.float32)
flat = lambda v=.5: np.full((N, N), v, np.float32)
norm = lambda h: (lambda a, b: np.clip((h - a) / max(b - a, 1e-6), 0, 1))(*np.percentile(h, [1, 99]))
def tone(c, k, even):
    l = (c ** 2.2) @ np.array([.2126, .7152, .0722], np.float32); big = wide(l, N / 7); l = l / (big / big.mean()) ** even; l = l / l.mean(); l = np.exp(np.log(np.clip(l, .04, 8)) * k); l = l / l.mean(); return np.clip(np.where(l > 1.5, 1.5 + .5 * np.tanh((l - 1.5) / .5), l) * .5, 0, 1)
T = [flat() for _ in range(LAYERS)]; R = [flat() for _ in range(LAYERS)]; S = [flat() for _ in range(LAYERS)]; H = [flat(1) for _ in range(LAYERS)]; NX = [flat() for _ in range(LAYERS)]; NY = [flat() for _ in range(LAYERS)]
for i, (name, k, even, sat) in SCANS.items():
    c = scan(name, 'diff'); T[i] = tone(c, k, even); r = scan(name, 'rough'); R[i] = np.clip(.55 + (r - r.mean()) * 1.2, 0, 1); H[i] = norm(scan(name, 'disp')); n = scan(name, 'nor') * 2 - 1; n /= np.linalg.norm(n, axis=-1, keepdims=True); NX[i], NY[i] = n[..., 0] * .5 + .5, n[..., 1] * .5 + .5
    if sat: m = c.max(-1); s = (m - c.min(-1)) / np.maximum(m, .02); S[i] = np.clip(.5 * (s / max(s.mean(), .02)), 0, 1)
g = tone(scan(GRIT, 'diff'), 1.2, .95); T[4] = np.clip(T[4] + (g - .5) * .55, 0, 1); q = scan(GRIT, 'nor') * 2 - 1; NX[4] = np.clip(NX[4] + q[..., 0] * .22, 0, 1); NY[4] = np.clip(NY[4] + q[..., 1] * .22, 0, 1)
# 8: brushed metal, drawn here because painted street furniture needs something quieter than any scan. 9 stays perfectly plain
b = np.apply_along_axis(lambda a: np.convolve(np.r_[a[-20:], a, a[:20]], np.ones(41) / 41, 'valid'), 1, noise(.2, 11, 30)); T[8] = np.clip(.5 + .10 * b + .02 * noise(2.2, 5, 2, 80), 0, 1); R[8] = np.clip(.52 + .16 * b + .06 * noise(2, 6, 2, 60), 0, 1); NY[8] = np.clip(.5 + .02 * (np.roll(b, -1, 0) - np.roll(b, 1, 0)), 0, 1)
# 14: soft clouds for wear, dirt, puddles and patches. Tone and saturation hold two different ones
f, g = noise(1.2, 1, 8), noise(2.4, 2, 2, 60); T[14] = np.clip(.5 + .03 * f + .055 * g, 0, 1); S[14] = np.clip(.5 + .018 * f + .04 * noise(2.4, 22, 2, 60), 0, 1)
u8 = lambda a: (np.clip(a, 0, 1) * 255).round().astype(np.uint8)
half = lambda a: a.reshape(N // 2, 2, N // 2, 2).mean((1, 3))
sheets = {'tone': (np.concatenate(T), 74, 70), 'bump': (np.concatenate([np.concatenate(NX), np.concatenate(NY)], 1), 64, 62), 'traits': (np.concatenate([np.concatenate([half(a) for a in A]) for A in (R, S, H)], 1), 70, 68)}
os.makedirs(f'{OUT}/small', exist_ok=True)
for name, (a, big, small) in sheets.items():
    h, w = a.shape; Image.fromarray(u8(a)).save(f'{OUT}/{name}.webp', quality=big, method=6); Image.fromarray(u8(a.reshape(h // 2, 2, w // 2, 2).mean((1, 3)))).save(f'{OUT}/small/{name}.webp', quality=small, method=6)
    print(name, a.shape, os.path.getsize(f'{OUT}/{name}.webp') // 1000, 'KB, small', os.path.getsize(f'{OUT}/small/{name}.webp') // 1000, 'KB')
