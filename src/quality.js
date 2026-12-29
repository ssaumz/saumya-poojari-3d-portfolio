// One visual target for everyone, and no settings to choose from. The canvas always matches the screen closely, so edges stay sharp.
// What follows the machine is how many pixels the 3D scene behind it is worked out in, and how often a few costly effects are redone.
const touch = matchMedia('(pointer:coarse)').matches;
export const TARGET = touch
  ? { out: 2, outPixels: 2.7e6, dpr: 1.6, pixels: 1.25e6, least: 1.1, msaa: 2, shadow: 1536, fur: 8, taps: [7, 6], steps: 20, mips: 5, redraw: 40 }
  : { out: 2, outPixels: 4.2e6, dpr: 1.6, pixels: 2.1e6, least: 0, msaa: 4, shadow: 2048, fur: 12, taps: [11, 9], steps: 34, mips: 6, redraw: 26 };
const MIN = .62, SLOW = touch ? 1 / 47 : 1 / 52, FAST = 1 / 59, KEY = 'cat-tune', fit = (dpr, pixels) => Math.min(devicePixelRatio || 1, dpr, Math.sqrt(pixels / Math.max(1, innerWidth * innerHeight)));

export const quality = {
  touch, scale: 1, lean: 0, // lean 1: reflections off, shadows less often. lean 2: lighter edges and a smaller shadow map as well
  get out() { return Math.max(.75, fit(TARGET.out, TARGET.outPixels)); }, // the canvas, in pixels for each CSS pixel
  get ratio() { const full = fit(TARGET.dpr, TARGET.pixels); return Math.min(this.out, Math.max(.55, Math.min(full, TARGET.least), full * this.scale)); }, // the scene
  get redraw() { return TARGET.redraw * (this.lean ? 1.6 : 1); },
  // Feed it frame times in seconds. Returns true when something should change. Pixels go first, a little; then effects; then more pixels
  watch(dt) {
    if (dt > .25) { this.n = 0; return false; } // tab was hidden or a city was loading
    this.avg = (this.avg ?? dt) * .95 + dt * .05; this.n = (this.n || 0) + 1; if (this.n < 50) return false; const done = () => { this.n = 0; this.good = 0; try { sessionStorage.setItem(KEY, JSON.stringify([this.scale, this.lean])); } catch { /* private mode */ } return true; };
    if (this.avg > SLOW) {
      const floor = this.lean < 1 ? .85 : this.lean < 2 ? .74 : MIN; if (this.scale > floor) { this.scale = Math.max(floor, this.scale * Math.max(.8, Math.sqrt(SLOW / this.avg))); this.fell = (this.fell || 0) + 1; return done(); }
      if (this.lean < 2) { this.lean++; return done(); }
    }
    // Climb back slowly, and stop trying after it has fallen a few times, so the picture never pumps
    if (this.avg < FAST && this.scale < 1 && (this.fell || 0) < 4) { if ((this.good = (this.good || 0) + 1) > 500) { this.scale = Math.min(1, this.scale * 1.12); return done(); } } else this.good = 0;
    return false;
  },
};
// Going from page to page in one visit, start from what this machine settled on. A phone with little memory or few cores starts a step lower
try { const q = JSON.parse(sessionStorage.getItem(KEY)); if (q) { quality.scale = Math.min(1, Math.max(MIN, +q[0] || 1)); quality.lean = Math.min(2, +q[1] || 0); } else if (touch && ((navigator.deviceMemory || 8) < 4 || (navigator.hardwareConcurrency || 8) <= 4)) { quality.scale = .85; quality.lean = 1; } } catch { /* private mode */ }
