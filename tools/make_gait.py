# Turns motion-capture walks into the small looping gaits the people in the street use (src/gait.data.js).
# Input: BVH conversions of the CMU Graphics Lab Motion Capture Database (free for any use, see public/third-party-notices.txt).
# Each take is cut to its cleanest single stride, turned onto our 17-bone skeleton and kept as a few Fourier terms per joint.
# usage: python tools/make_gait.py <folder with .bvh files> [--all]
import sys, os, json
import numpy as np
src = sys.argv[1]; H = 6
TAKES = [('07_01', 'even'), ('08_01', 'long'), ('16_15', 'loose'), ('35_01', 'light'), ('39_02', 'firm'), ('12_01', 'easy'), ('08_04', 'slow'), ('37_01', 'amble')]
if '--all' in sys.argv: TAKES = [(f[:-4], f[:-4]) for f in sorted(os.listdir(src)) if f.endswith('.bvh')]
J = dict(pelvis=(None, 0, .95, 0), spine=('pelvis', 0, 1.07, -.005), chest=('spine', 0, 1.24, -.01), neck=('chest', 0, 1.47, -.018), head=('neck', 0, 1.555, -.004))
for s, x in (('L', 1), ('R', -1)): J.update({'arm' + s: ('chest', .178 * x, 1.415, -.012), 'fore' + s: ('arm' + s, .335 * x, 1.17, -.018), 'hand' + s: ('fore' + s, .468 * x, .965, .01), 'leg' + s: ('pelvis', .092 * x, .915, 0), 'shin' + s: ('leg' + s, .1 * x, .495, .012), 'foot' + s: ('shin' + s, .104 * x, .085, -.022)})
MAP = dict(pelvis='Hips', spine='Spine', chest='Spine1', neck='Neck1', head='Head'); CHILD = {}
for s, n in (('L', 'Left'), ('R', 'Right')):
    MAP.update({'arm' + s: n + 'Arm', 'fore' + s: n + 'ForeArm', 'leg' + s: n + 'UpLeg', 'shin' + s: n + 'Leg', 'foot' + s: n + 'Foot'})
    CHILD.update({'arm' + s: ('fore' + s, n + 'ForeArm'), 'fore' + s: ('hand' + s, n + 'Hand'), 'leg' + s: ('shin' + s, n + 'Leg'), 'shin' + s: ('foot' + s, n + 'Foot'), 'foot' + s: (None, n + 'ToeBase')})
def rot(ax, a):
    c, s = np.cos(a), np.sin(a); o, z = np.ones_like(a), np.zeros_like(a)
    return np.stack({'X': [o, z, z, z, c, -s, z, s, c], 'Y': [c, z, s, z, o, z, -s, z, c], 'Z': [c, -s, z, s, c, z, z, z, o]}[ax], -1).reshape(*a.shape, 3, 3)
def load(f):
    T = open(f).read().split('MOTION'); par, off, ch, names, st = {}, {}, {}, [], []; cur = None
    for l in T[0].splitlines():
        w = l.split()
        if not w: continue
        if w[0] in ('ROOT', 'JOINT'): cur = w[1]; names.append(cur); par[cur] = st[-1] if st else None
        elif w[0] == 'End': cur = None
        elif w[0] == 'OFFSET' and cur: off[cur] = np.array(list(map(float, w[1:4])))
        elif w[0] == 'CHANNELS': ch[cur] = w[2:]
        elif w[0] == '{': st.append(cur)
        elif w[0] == '}': st.pop()
    L = T[1].strip().splitlines(); dt = float(L[1].split()[-1]); D = np.array([list(map(float, l.split())) for l in L[2:]]); G, X, i = {}, {}, 0
    for n in names:
        R = np.broadcast_to(np.eye(3), (len(D), 3, 3)); p = np.broadcast_to(off[n], (len(D), 3)).copy()
        for c in ch[n]:
            v = D[:, i]; i += 1
            if c.endswith('position'): p[:, 'XYZ'.index(c[0])] = v
            else: R = R @ rot(c[0], np.radians(v))
        q = par[n]; G[n] = R if q is None else G[q] @ R; X[n] = p if q is None else X[q] + np.einsum('nij,j->ni', G[q], off[n])
    return G, X, off, dt
def arc(a, b):  # the shortest turn taking direction a to b
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b); v = np.cross(a, b); c = a @ b; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)
def euler(M): return np.stack([np.arcsin(np.clip(-M[:, 1, 2], -1, 1)), np.arctan2(M[:, 0, 2], M[:, 2, 2]), np.arctan2(M[:, 1, 0], M[:, 1, 1])], -1)  # YXZ
def gait(take):
    G, X, off, dt = load(f'{src}/{take}.bvh'); G = {k: v[1:] for k, v in G.items()}; X = {k: v[1:] for k, v in X.items()}  # frame 0 is the T-pose
    # heel strikes of the left foot: furthest ahead of the hips along the way of travel
    hip = X['Hips']; k = 25; v = np.zeros_like(hip); v[k:-k] = hip[2 * k:] - hip[:-2 * k]; v[:k] = v[k]; v[-k:] = v[-k - 1]; v[:, 1] = 0; sp = np.linalg.norm(v, axis=1); f = v / np.maximum(sp, 1e-6)[:, None]
    e = ((X['LeftFoot'] - hip) * f).sum(1); pk = [i for i in range(30, len(e) - 30) if e[i] == e[i - 30:i + 31].max() and e[i] > .5 * np.percentile(e, 98)]
    pose = np.concatenate([(G[MAP[b]]).reshape(len(e), 9) for b in MAP], 1); best = None
    for a, b in zip(pk, pk[1:]):
        if not .7 < (b - a) * dt < 1.8: continue
        A, B = f[a], f[b]; turn = abs(np.arctan2(A[0] * B[2] - A[2] * B[0], A @ B)); gap = np.linalg.norm(pose[a] - pose[b]) + 2 * turn + .8 * np.std(sp[a:b]) / sp[a:b].mean()
        if best is None or gap < best[0]: best = (gap, a, b)
    if best is None: return None
    gap, a, b = best; d = hip[b] - hip[a]; back = rot('Y', np.array(-np.arctan2(d[0], d[2]))); T = {}
    for n in MAP:
        g = back @ G[MAP[n]][a:b + 1]
        if n in CHILD:
            c, sc = CHILD[n]; td = np.array([.0, -.045, .15]) if c is None else np.array(J[c][1:]) - np.array(J[n][1:]); g = g @ arc(td, off[sc])
        T[n] = g
    for q in 'LR':  # the marker suits read a few degrees of bend in a straight knee: take that out, half above and half below (our legs at rest are bent by 6 degrees)
        bend = euler(np.swapaxes(T['leg' + q], 1, 2) @ T['shin' + q])[:, 0]; k = (np.percentile(bend, 6) + np.radians(3)) / 2; T['leg' + q] = T['leg' + q] @ rot('X', np.array(k)); T['shin' + q] = T['shin' + q] @ rot('X', np.array(-k)); print('  knee', q, round(float(np.degrees(2 * k)), 1), end='')
    for n in ('footL', 'footR'):  # a foot that carries weight is flat on the ground
        toe = T[n][:, :, 2]; y = X[MAP[n]][a:b + 1]; sl = np.linalg.norm(np.gradient(y, axis=0), axis=1); m = sl < np.percentile(sl, 18); T[n] = T[n] @ rot('X', np.array(np.median(np.arcsin(np.clip(toe[m, 1], -1, 1)))))
    m = np.median(np.arcsin(np.clip(T['head'][:, 1, 2], -1, 1))); T['head'] = T['head'] @ rot('X', np.array(m + .03)); m = np.median(euler(T['head'])[:, 1]); T['head'] = rot('Y', np.array(-m)) @ T['head']
    for n in ('pelvis', 'chest'): T[n] = rot('Y', np.array(-np.median(euler(T[n])[:, 1]))) @ T[n]
    out = {}; N = b - a; t = np.arange(N) / N
    for n in MAP:
        p = J[n][0]; L = T[n] if p is None else np.swapaxes(T[p], 1, 2) @ T[n]; E = np.unwrap(euler(L), axis=0); E = E[:-1] - (E[-1] - E[0]) * t[:, None] + (E[-1] - E[0]) / 2; rows = []
        for ax in range(3):
            F = np.fft.rfft(E[:, ax]) / N; rows.append([round(float(np.degrees(F[0].real)) * 10)] + [round(float(np.degrees(q)) * 10) for h in range(1, H + 1) for q in (2 * F[h].real, -2 * F[h].imag)])
        out[n] = rows
    leg = np.linalg.norm(off['LeftLeg']) + np.linalg.norm(off['LeftFoot']); return dict(gap=round(float(gap), 2), T=round(N * dt, 2), step=round(float(np.linalg.norm(d[[0, 2]]) / leg), 2), bones=out)
R = {}
for take, name in TAKES:
    g = gait(take); print(take, name, None if g is None else {k: g[k] for k in ('gap', 'T', 'step')})
    if g: R[name] = g
if '--all' not in sys.argv:
    names = list(MAP); body = ',\n'.join(f"  {n}: {json.dumps([sum(g['bones'][b], []) for b in names], separators=(',', ':'))}" for n, g in R.items())
    open('src/gait.data.js', 'w').write(f"// Walks recorded from real people, made by tools/make_gait.py from the CMU Graphics Lab Motion Capture Database.\n// For each bone: x, y and z angles as a mean and {H} cosine/sine pairs over one stride, in tenths of a degree. 0 = left heel strike.\nexport const TERMS = {H}, BONES = {json.dumps(names)};\nexport const GAITS = {{\n{body},\n}};\n"); print(os.path.getsize('src/gait.data.js'))
