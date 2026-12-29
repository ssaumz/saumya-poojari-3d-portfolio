# Builds the foliage atlas from CC0 leaf scans: ambientCG LeafSet019, LeafSet022, LeafSet024 and Poly Haven
# jacaranda_tree and fir_sapling_medium (colour and alpha maps at 1K). Four square cells, stems on the left:
# 0 broadleaf spray, 1 palm frond, 2 conifer bough with snow, 3 feathery compound leaf.
# usage: python tools/make_foliage.py <folder with the scans>
import sys, os, glob
import numpy as np
from PIL import Image
from scipy import ndimage as nd
src = sys.argv[1]; S = 1024; OUT = 512; R = np.random.RandomState(7)
def rgba(c, a):
    c = Image.open(c).convert('RGB'); a = Image.open(a).convert('L').resize(c.size); c.putalpha(a); return c
def pieces(im, least=6000):  # every separate leaf in a scan, trimmed
    a = np.asarray(im)[..., 3] > 100; lab, n = nd.label(nd.binary_dilation(a, iterations=2)); out = []
    for i, box in enumerate(nd.find_objects(lab)):
        m = (lab[box] == i + 1); 
        if m.sum() < least: continue
        p = np.asarray(im)[box].copy(); p[..., 3] = np.where(m, p[..., 3], 0); out.append(Image.fromarray(p))
    return out
cg = lambda n: rgba(*(glob.glob(f'{src}/{n}/*{k}.jpg')[0] for k in ('Color', 'Opacity')))
ph = lambda n, k: rgba(glob.glob(f'{src}/{n}_{k}_diff.*')[0], glob.glob(f'{src}/{n}_{k}_alpha.*')[0])
broad = [p.rotate(-90, expand=True) for p in pieces(cg('LeafSet024'))]   # stem on the left
slim = [p.rotate(-90, expand=True) for p in pieces(cg('LeafSet022'))][1:3]
yew = [p.rotate(180, expand=True) for p in pieces(cg('LeafSet019'), 20000)]
fern = pieces(ph('jacaranda_tree', 'leaves'), 30000)
fir = [p.rotate(-90, expand=True) for p in pieces(ph('fir_sapling_medium', 'twigs').crop((160, 0, 1024, 860)), 4000)]
def put(cell, im, x, y, l, a, w=None, k=1.0, tint=(1, 1, 1)):  # l long, stem end at x,y, turned by a (radians, clockwise)
    w = w or l * im.height / im.width; q = np.asarray(im.resize((max(2, int(l)), max(2, int(w))), Image.LANCZOS)).astype(np.float32); q[..., :3] = np.clip(q[..., :3] * k * np.array(tint), 0, 255)
    im = Image.fromarray(q.astype(np.uint8)); pad = Image.new('RGBA', (int(2 * l) + 8, int(2 * max(l, w)) + 8)); c = (pad.width // 2, pad.height // 2); pad.paste(im, (c[0], c[1] - im.height // 2)); pad = pad.rotate(-np.degrees(a), Image.BICUBIC, center=c)
    x, y = int(x - c[0]), int(y - c[1]); full = Image.new('RGBA', cell.size); full.paste(pad, (x, y)); cell.alpha_composite(full)
def line(cell, pts, w, c):
    from PIL import ImageDraw; d = ImageDraw.Draw(cell); d.line([tuple(p) for p in pts], fill=c + (255,), width=w, joint='curve')
new = lambda: Image.new('RGBA', (S, S))
# broadleaf: twigs radiating from the middle, leaves along them, darker underneath
c0 = new()
for lay in range(4):
    for t in range(11):
        a = t / 11 * 6.283 + R.rand() * .6 + lay; d = 380 * (.62 + .38 * R.rand()) * (1 - lay * .13); e = (512 + np.cos(a) * d, 512 + np.sin(a) * d); line(c0, [(512, 512), e], 5, (74, 62, 44))
        for j in range(6):
            u = .3 + j * .14; sg = 1 if j % 2 else -1; l = (118 + R.rand() * 40); put(c0, broad[R.randint(len(broad))], 512 + np.cos(a) * d * u, 512 + np.sin(a) * d * u, l, a + sg * (.85 - .1 * j) + R.randn() * .18, l * (.5 + .22 * R.rand()), .5 + .14 * lay + .16 * R.rand(), (.92 + .16 * R.rand(), 1, .8 + .2 * R.rand()))
for t in range(9): put(c0, broad[t % len(broad)], 512, 512, 120, t * .7, 74, .95 + .1 * R.rand(), (1, 1, .85))
# palm: long narrow leaflets off a rib
c1 = new()
for i in range(96):
    u = i / 95; x = 40 + u * 930; h = 440 * np.sin(np.pi * min(1, u * .84 + .13)) ** .65
    for sg in (-1, 1): put(c1, slim[R.randint(2)], x - 26 * (1 - u), 512 - sg * 26, max(60, h * (1 + .08 * R.randn())), sg * (1.12 - .72 * u) + R.randn() * .045, 21, .62 + .3 * R.rand(), (.95 + .2 * R.rand(), 1, .85))
line(c1, [(8, 512), (985, 512)], 11, (122, 118, 62))
# conifer: scanned sprays stepped along a woody stem, then snow lying on them
c2 = new(); 
for lay in range(2):
    for i in range(13):
        u = i / 12; x = 70 + u * 690; l = (1 - u * .62) * (430 if lay else 470)
        for sg in (-1, 1): p = (yew if (i + lay) % 3 else fir)[R.randint(len(yew if (i + lay) % 3 else fir))]; put(c2, p, x + R.rand() * 20, 512, l * (.9 + .2 * R.rand()), sg * (1.0 - .32 * u) + R.randn() * .07, None if l > 200 else l * .5, (.62, .92)[lay] + .2 * R.rand(), (.72, .92, .86))
put(c2, yew[0], 690, 512, 320, 0, None, .95, (.72, .92, .86)); line(c2, [(6, 512), (820, 512)], 13, (70, 52, 40))
q = np.asarray(c2).astype(np.float32); al = q[..., 3] / 255; N = lambda k: (lambda n: (n - n.mean()) / n.std())(nd.gaussian_filter(R.rand(S, S), k)); n = N(15) * .55 + N(5) * .55; dens = nd.gaussian_filter(al, 7); lum = nd.gaussian_filter(q[..., :3].mean(-1), 2) / 90
sn = np.clip((n * .7 + dens * .8 + lum * .5 - 1.75) * 1.5, 0, 1) * np.clip(nd.gaussian_filter(al, 1) * 2 - .5, 0, 1); sh = (.93 + .035 * N(4))[..., None]
q[..., :3] = q[..., :3] * (1 - sn[..., None]) + np.array([222, 230, 242]) * sh * sn[..., None]; q[..., 3] = np.maximum(q[..., 3], np.where(sn > .4, 255, 0)); c2 = Image.fromarray(q.astype(np.uint8))
# feathery: whole scanned fronds fanned out
c3 = new(); fern = [f if np.asarray(f)[:, :40, 3].sum() < np.asarray(f)[:, -40:, 3].sum() else f.transpose(Image.FLIP_LEFT_RIGHT) for f in fern]; fern = [f.transpose(Image.FLIP_LEFT_RIGHT) if np.asarray(f)[:, :60, 3].astype(int).any(1).sum() > np.asarray(f)[:, -60:, 3].astype(int).any(1).sum() else f for f in fern]
for lay in range(3):
    for i, a in enumerate(np.linspace(-1.0, 1.0, 5)): put(c3, fern[(i + lay) % len(fern)], 70 + lay * 90, 512 + a * 30, 800 - abs(a) * 260 - lay * 60, a * .95 + R.randn() * .08, None, .6 + .2 * lay, (.95, 1.05, .8))
def finish(c):  # shrink with colour spread past the edges, so no dark fringe
    q = np.asarray(c).astype(np.float32); a = q[..., 3:] / 255; p = q[..., :3] * a; f = lambda v: v.reshape(OUT, S // OUT, OUT, S // OUT, -1).mean((1, 3)); a, p = f(a), f(p); col = p / np.maximum(a, 1e-3)
    bl = lambda v: nd.gaussian_filter(v, (12, 12, 0)); bg = bl(p) / np.maximum(bl(a), 1e-4); a[:2] = a[-2:] = 0; a[:, :1] = a[:, -2:] = 0; return np.concatenate([np.where(a > .35, col, bg), a * 255], -1).clip(0, 255).astype(np.uint8)
A = Image.fromarray(np.concatenate([finish(c) for c in (c0, c1, c2, c3)], 1)); here = 'public/textures'; os.makedirs(here + '/small', exist_ok=True)
A.save(f'{here}/foliage.webp', quality=86, method=6); A.resize((A.width // 2, A.height // 2), Image.LANCZOS).save(f'{here}/small/foliage.webp', quality=82, method=6)
