"""Writes all the sound of the 3D world except the cat's meow: one ambient piece of music, and a few faint city sounds.

    python3 tools/make_audio.py        (needs numpy and ffmpeg)

Everything is composed or synthesised here. No recordings are used, so there are no voices in it and nothing to license.
It writes public/audio/ambient.mp3, mumbai.mp3 and us.mp3, and src/clips.js. Each city's sounds are a file of their own,
so a visitor only downloads the ones for the city they are in.
"""
import json, subprocess, sys
import numpy as np

SR, PAD, GAP = 32000, .2, .25
OUT = sys.argv[1] if len(sys.argv) > 1 else 'public/audio'
R = np.random.default_rng(7)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
clock = lambda sec: np.arange(int(sec * SR)) / SR


def write(name, x, kbps, rate=SR):
    x = np.atleast_2d(x)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', str(len(x)), '-i', '-', '-map_metadata', '-1', '-ar', str(rate), '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', f'{OUT}/{name}.mp3'], input=x.T.astype('<f4').tobytes(), check=True)


def shape(x, curve):  # filter by drawing the response: curve(frequency) -> gain
    n = len(x); return np.fft.irfft(np.fft.rfft(x) * curve(np.fft.rfftfreq(n, 1 / SR)), n)


def band(lo, hi, steep=2):
    return lambda f: 1 / np.sqrt(1 + (lo / np.maximum(f, 1)) ** (2 * steep)) / np.sqrt(1 + (f / hi) ** (2 * steep))


# ── the music: slow warm chords, a few soft notes, no beat ──
# It is written into a circular buffer: what rings past the end wraps round to the start, so it repeats without a seam.
def music(seconds=96):
    n = seconds * SR; dry, wet = np.zeros((2, n)), np.zeros((2, n))

    def add(x, at, gain, pan, send):
        i = (int(at * SR) + np.arange(len(x))) % n
        for c, g in enumerate((np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4))): np.add.at(dry[c], i, x * g * gain); np.add.at(wet[c], i, x * g * gain * send)

    def pad(m, hold):  # three voices slightly apart, opening and closing slowly
        t = clock(hold + 6); x = 0
        for d in (-.0021, .0002, .0024): x = x + sum(np.sin(2 * np.pi * hz(m) * (1 + d) * k * t + R.uniform(0, 6.28)) * .38 ** (k - 1) / k for k in range(1, 5))
        return x / 3 * np.sin(np.pi * np.clip(t / (hold + 6), 0, 1)) ** 1.4

    def note(m):  # a felt piano, far away
        t = clock(6); f = hz(m); x = sum(np.sin(2 * np.pi * f * k * t) / k ** 2.3 * np.exp(-t * (.55 + .5 * k)) for k in range(1, 6))
        return x * np.minimum(1, t / .035) * np.minimum(1, (6 - t) / 1.5)

    chords = [(38, 57, 61, 64, 66), (35, 57, 62, 66, 69), (43, 59, 62, 66, 69), (45, 57, 62, 64, 71), (38, 57, 62, 64, 69), (42, 57, 61, 64, 69), (43, 57, 59, 62, 66), (45, 59, 62, 64, 69)]
    each = seconds / len(chords)
    for i, (root, *ch) in enumerate(chords):
        add(pad(root, each), i * each - 3, .16, 0, .25)
        for k, m in enumerate(ch): add(pad(m, each), i * each - 3 + k * .5, .15, (k - 1.5) * .45, .8)
        tones = [m + 12 for m in ch if m + 12 < 84]
        for at in sorted(R.uniform(1, each - 2, 3)): add(note(int(R.choice(tones))), i * each + at, .05 + .03 * R.random(), R.uniform(-.5, .5), 1.6)
    k = 4 * SR; t = np.arange(k) / SR; f = np.fft.rfftfreq(n, 1 / SR); out = []
    for c in range(2):
        ir = np.zeros(n); ir[:k] = R.normal(0, 1, k) * np.exp(-t / 1.1) * np.minimum(1, t / .05); H = np.fft.rfft(ir) / np.sqrt(np.sum(ir ** 2)) / (1 + (f / 1900) ** 2)
        X = (np.fft.rfft(dry[c]) + np.fft.rfft(wet[c]) * H) * band(45, 2600)(f); out.append(np.fft.irfft(X, n))
    x = np.array(out); x *= 10 ** (-24 / 20) / np.sqrt(np.mean(x ** 2)); p = int(PAD * SR)
    write('ambient', np.concatenate([x[:, -p:], x, x[:, :p]], axis=1), 40, 22050); return seconds, x  # nothing in it is higher than about 4 kHz


# ── the city: every sound is distant, rises out of nothing and sinks back into it ──
def swell(sec, up, down): t = clock(sec); s = lambda u: np.clip(u, 0, 1) ** 2 * (3 - 2 * np.clip(u, 0, 1)); return s(t / up) * s((sec - t) / down)


def far(x, wet=.5, tail=1.6):  # the air and the walls between here and there
    ir = R.normal(0, 1, int(tail * SR)) * np.exp(-clock(tail) / (tail / 4)); n = len(x) + len(ir); return x + wet * np.fft.irfft(np.fft.rfft(x, n) * np.fft.rfft(ir / np.sqrt(np.sum(ir ** 2)), n), n)[:len(x)]


def drift(sec, lo, hi, parts=5): t = clock(sec); return sum(np.sin(2 * np.pi * R.uniform(lo, hi) * t + R.uniform(0, 6.28)) for _ in range(parts)) / parts


def road(sec):  # tyres on a road a few streets away
    n = int(sec * SR); return shape(R.normal(0, 1, n), band(90, 420)) * (1 + .5 * drift(sec, .05, .22)) * swell(sec, 7, 8)


def car(sec, rev, pace):  # one vehicle going by
    t = clock(sec); u = (t - sec * .48) * pace; near = 1 / (1 + u * u); shift = 1 - .035 * u / np.sqrt(1 + u * u); ph = 2 * np.pi * np.cumsum(rev * shift) / SR
    hum = sum(np.sin(ph * k + k) / k ** 1.2 for k in (1, 2, 3, 4)); tyres = shape(R.normal(0, 1, len(t)), band(180, 800)); tyres /= tyres.std()
    return far(shape((.5 * hum + tyres * (.4 + .6 * near)) * near, band(70, 900)), .35) * swell(sec, 2.5, 3)


def train(sec, horn):  # wheels over joints, and sometimes two soft notes of a horn
    t = clock(sec); x = shape(R.normal(0, 1, len(t)), band(60, 260)); x /= x.std(); x *= 1 + .25 * drift(sec, .3, 1.1)
    hit = shape(R.normal(0, 1, int(.16 * SR)) * np.exp(-clock(.16) / .045), band(190, 640)); hit /= np.abs(hit).max(); at = .4
    while at < sec - .6:
        for d in (0, .17): i = int((at + d) * SR); x[i:i + len(hit)] += hit * 7 * R.uniform(.7, 1)
        at += .92
    x *= swell(sec, 6, 7)
    if horn:
        for at, long in ((sec * .3, 1.5), (sec * .3 + 2.1, 2.4)):
            u = clock(long); h = sum(np.sin(2 * np.pi * f * k * u + f) / k ** 1.6 for f in (277, 330, 392, 440) for k in (1, 2, 3)) * swell(long, .35, .7); i = int(at * SR); x[i:i + len(h)] += h * 1.1
    return far(shape(x, band(60, 700)), .7, 2.4)


def siren(sec, turn):  # many blocks away: a slow wail with the edge worn off
    t = clock(sec); u = (t / turn) % 1; sweep = np.where(u < .38, u / .38, 1 - (u - .38) / .62); f = (560 + 480 * (sweep * sweep * (3 - 2 * sweep))) * (1.012 - .024 * t / sec); ph = 2 * np.pi * np.cumsum(f) / SR
    return far(shape((np.sin(ph) + .22 * np.sin(2 * ph) + .08 * np.sin(3 * ph)) * (1 + .3 * drift(sec, .1, .4)), band(300, 900)), 1.3, 2.8) * swell(sec, 5, 7)


def city():
    made = {'road': [road(26), road(30)], 'car': [car(9, 41, 1.0), car(8, 52, 1.25), car(10, 36, .85)], 'train': [train(18, False), train(20, True)], 'siren': [siren(15, 4.6), siren(17, 5.4)]}
    clips = {}
    for file, names in {'mumbai': ('road', 'car'), 'us': ('train', 'siren')}.items():
        sheet, at = [np.zeros(int(GAP * SR))], GAP
        for name in names:
            for x in made[name]: x = x / np.sqrt(np.mean(x ** 2)) * .1; x *= min(1, .7 / np.abs(x).max()); clips.setdefault(name, (file, []))[1].append([round(at, 3), round(len(x) / SR, 3)]); sheet += [x, np.zeros(int(GAP * SR))]; at += len(x) / SR + GAP
        write(file, np.concatenate(sheet), 32, 16000)  # nothing in it is higher than 1 kHz, so it can be a small file
    return clips


if __name__ == '__main__':
    length, _ = music(); clips = city()
    meow = [[.14, .62], [.9, .74], [1.78, 1.42], [3.34, 1.05], [4.53, 1.36], [6.03, .68], [6.85, .92]]  # public/audio/cat.mp3, cut by hand
    body = ''.join(f"  {k}: {{ file: '{f}', at: {json.dumps(v, separators=(',', ':'))} }},\n" for k, f, v in [*((k, f, v) for k, (f, v) in clips.items()), ('meow', 'cat', meow)])
    open('src/clips.js', 'w').write(f"// Written by tools/make_audio.py: the length of the music, and where each sound sits in its file, as [start, length] in seconds.\nexport const PAD = {PAD}, LENGTH = {length};\nexport const CLIPS = {{\n{body}}};\n")
    print('music', length, 's; city', {k: [q[1] for q in v] for k, (_, v) in clips.items()})
