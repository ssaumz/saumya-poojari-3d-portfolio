// One visual target for everyone, and no settings to choose from. The canvas always matches the screen closely, so edges stay sharp.
// What follows the machine is how many pixels the 3D scene behind it is worked out in, and how often a few costly effects are redone.
const touch = matchMedia('(pointer:coarse)').matches;
export const TARGET = touch
  ? { out: 2, outPixels: 2.7e6, dpr: 1.6, pixels: 1.25e6, least: 1.1, msaa: 2, shadow: 1536, fur: 8, taps: [7, 6], steps: 20, mips: 5, redraw: 40 }
  : { out: 2, outPixels: 4.2e6, dpr: 1.6, pixels: 2.1e6, least: 0, msaa: 2, shadow: 2048, fur: 12, taps: [11, 9], steps: 34, mips: 6, redraw: 26 };
const MIN = .62, SLOW = 1 / 46, KEY = 'cat-tune', fit = (dpr, pixels) => Math.min(devicePixelRatio || 1, dpr, Math.sqrt(pixels / Math.max(1, innerWidth * innerHeight)));

export const quality = {
  touch, scale: 1, lean: 0, skip: 45, bad: 0, good: 0, // lean 1: reflections off, shadows less often. lean 2: lighter edges and a smaller shadow map as well
  get out() { return Math.max(.75, fit(TARGET.out, TARGET.outPixels)); }, // the canvas, in pixels for each CSS pixel
  get ratio() { const full = fit(TARGET.dpr, TARGET.pixels); return Math.min(this.out, Math.max(.55, Math.min(full, TARGET.least), full * this.scale)); }, // the scene
  get redraw() { return TARGET.redraw * (this.lean ? 1.6 : 1); },
  gap: touch ? 10 : 0, // the shortest time between two frames, in ms
  // After something loads the first frames say nothing about the machine
  rest() { this.n = 0; this.skip = 45; this.bad = 0; },
  // Feed it frame times in seconds. Returns true when something should change. It counts late frames over a second, so a single hitch changes
  // nothing and two bad seconds in a row do. Pixels go first, a little; then effects; then more pixels
  watch(dt) {
    if (dt > .12) { this.rest(); return false; } if (this.skip > 0) { this.skip--; return false; }
    const W = (this.W ||= new Float32Array(60)); W[this.n = (this.n || 0)] = dt; if (++this.n < W.length) return false; this.n = 0; let late = 0, on = 0; const quick = [...W].sort((a, b) => a - b)[6]; for (const t of W) { if (t > SLOW) late++; if (t < quick * 1.35) on++; }
    if (!this.gap && quick < .0112 && on < 45) { this.gap = 12; this.rest(); return false; } // a fast screen this machine cannot keep up with: an even half of its rate looks smoother than an uneven whole
    const done = () => { this.rest(); this.good = 0; try { sessionStorage.setItem(KEY, JSON.stringify([this.scale, this.lean])); } catch { /* private mode */ } return true; };
    if (late > 15) {
      this.good = 0; if (++this.bad < (late > 40 ? 1 : 2)) return false; this.fell = (this.fell || 0) + 1;
      const floor = this.lean < 1 ? .85 : this.lean < 2 ? .74 : MIN; if (this.scale > floor) { this.scale = Math.max(floor, this.scale * (late > 40 ? .85 : .92)); return done(); }
      if (this.lean < 2) { this.lean++; return done(); }
      return false;
    }
    this.bad = 0; // Climb back slowly, and stop trying after it has fallen a few times, so the picture never pumps
    if (late < 2 && this.scale < 1 && (this.fell || 0) < 3) { if (++this.good > 9) { this.scale = Math.min(1, this.scale * 1.1); return done(); } } else this.good = 0;
    return false;
  },
};
// Going from page to page in one visit, start from what this machine settled on. A phone with little memory or few cores starts a step lower
try { const q = JSON.parse(sessionStorage.getItem(KEY)); if (q) { quality.scale = Math.min(1, Math.max(MIN, +q[0] || 1)); quality.lean = Math.min(2, +q[1] || 0); } else if (touch && ((navigator.deviceMemory || 8) < 4 || (navigator.hardwareConcurrency || 8) <= 4)) { quality.scale = .85; quality.lean = 1; } } catch { /* private mode */ }
