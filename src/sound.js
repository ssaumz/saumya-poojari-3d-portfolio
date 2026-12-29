// The sound of the 3D world: one quiet ambient piece that plays everywhere, and now and then something faint from the city around it.
// Mumbai has a distant road and a passing vehicle, New Jersey and New York a distant train and, rarely, a siren. tools/make_audio.py makes them all.
import { PAD, LENGTH, CLIPS } from './clips.js';

const KEY = 'cat-sound', MUSIC = .42; // near -31 LUFS, well under a voice
// how loud, how long until the first one, and how long between two: [level, first, again], in seconds
const CITY = {
  mumbai: { road: [.095, [3, 7], [45, 80]], car: [.08, [14, 24], [28, 60]] },
  us: { train: [.1, [12, 24], [60, 110]], siren: [.05, [50, 90], [150, 280]] },
};
let ctx, master, music, fx, on = true, resting = 0, tune = null, place = null, due = {}, busy = 0, last = {}, meowed = 0; try { on = localStorage.getItem(KEY) !== 'off'; } catch { /* private mode */ }
const files = new Map(), playing = new Set(), now = () => ctx.currentTime, rand = (a, b) => a + Math.random() * (b - a), ready = () => ctx?.state === 'running' && on;

// Decoded at a low rate where the browser allows it: nothing in these files is high-pitched, and it takes half the memory
const decode = (b, name) => { let c = ctx; if (name !== 'cat') try { c = new OfflineAudioContext(1, 1, 22050); } catch { /* an older Safari */ } return c.decodeAudioData(b); };
function load(name) { // one request for each file, behind everything the picture needs, and tried again later if it fails
  if (!files.has(name)) files.set(name, fetch(`audio/${name}.mp3`, { priority: 'low' }).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(b => decode(b, name)).catch(() => { setTimeout(() => files.delete(name), 8000); return null; }));
  return files.get(name);
}
async function begin() { // the music fades in once and then never stops, so two tracks can never overlap
  if (tune) return; tune = 'loading'; const buf = await load('ambient'); if (!buf) { tune = null; return; }
  tune = ctx.createBufferSource(); tune.buffer = buf; tune.loop = true; tune.loopStart = PAD; tune.loopEnd = PAD + LENGTH; tune.connect(music); tune.start(0, PAD); music.gain.setTargetAtTime(MUSIC, now(), 1.8);
}
async function play(name, gain, pan = 0, rate = 1) {
  const c = CLIPS[name], asked = now(); let i = Math.floor(Math.random() * c.at.length); if (i === last[name]) i = (i + 1) % c.at.length; last[name] = i; const buf = await load(c.file), here = place;
  if (!buf || !ready() || now() - asked > .5) return; const [at, len] = c.at[i], s = ctx.createBufferSource(), g = ctx.createGain(), hit = { s, g }; s.buffer = buf; s.playbackRate.value = rate; g.gain.value = here === place ? gain : 0;
  let out = s.connect(g); if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; out = out.connect(p); } out.connect(fx); s.start(0, at, len); if (name !== 'meow') { playing.add(hit); s.onended = () => playing.delete(hit); }
}
// The sounds of a city are only fetched after a moment in that city, when its streets have loaded
let later = 0; function fetchCity() { clearTimeout(later); const here = place; if (here) later = setTimeout(() => { if (here === place && on && ctx) { load(here); load('cat'); } }, 2500); }
function wake() { clearTimeout(resting); if (ctx && on && !document.hidden && ctx.state !== 'running') ctx.resume().catch(() => {}); }
function level() { if (!ctx) return; const t = now(); master.gain.cancelScheduledValues(t); master.gain.setTargetAtTime(on && !document.hidden ? 1 : 0, t, .12); clearTimeout(resting); if (on && !document.hidden) wake(); else resting = setTimeout(() => ctx.suspend().catch(() => {}), 800); }

export const sound = {
  // Browsers only allow sound after a click, a tap or a key, so this is called from the first one
  start() {
    if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
      const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -10; lim.ratio.value = 6; master = ctx.createGain(); master.gain.value = on ? 1 : 0; music = ctx.createGain(); music.gain.value = 0; fx = ctx.createGain(); music.connect(master); fx.connect(master); master.connect(lim).connect(ctx.destination);
      for (const e of ['pointerdown', 'pointerup', 'touchend', 'keydown']) addEventListener(e, wake, { passive: true }); document.addEventListener('visibilitychange', level); if (!on) ctx.suspend().catch(() => {}); }
    wake(); if (on) { begin(); fetchCity(); }
  },
  // Arriving somewhere: 'mumbai', 'us' or null. The music sinks and comes back, and whatever was heard in the last city fades away
  arrive(city = null) {
    place = city; due = {}; const t = performance.now() / 1000; for (const [name, q] of Object.entries(CITY[city] || {})) due[name] = t + rand(...q[1]); busy = 0; if (!ctx) return;
    for (const h of playing) { h.g.gain.setTargetAtTime(0, now(), .5); h.s.stop(now() + 3); } playing.clear(); for (const n in CITY) if (city && n !== city) files.delete(n); fetchCity();
    if (tune?.loop) { music.gain.cancelScheduledValues(now()); music.gain.setTargetAtTime(MUSIC * .4, now(), .5); music.gain.setTargetAtTime(MUSIC, now() + 1.8, 1.5); }
  },
  // Called while walking. One city sound at a time, except that a vehicle may pass over the distant road
  tick() {
    if (!ready() || !place) return; const t = performance.now() / 1000;
    for (const [name, [gain, , again]] of Object.entries(CITY[place])) if (t > due[name]) { if (name !== 'car' && t < busy) { due[name] = busy + rand(6, 15); continue; } due[name] = t + rand(...again); if (name !== 'car') busy = t + 30; play(name, gain * rand(.8, 1), rand(-.6, .6), rand(.95, 1.04)); }
  },
  toggle(v) { on = v ?? !on; try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* private mode */ } if (ctx) { level(); if (on) this.start(); } return on; },
  get on() { return on; },
  meow() { const t = performance.now(); if (!ready() || t < meowed) return; meowed = t + 1600; play('meow', rand(.26, .34), 0, rand(.95, 1.06)); }, // only when the visitor asks for it
  get state() { return { ctx: ctx?.state, on, place, music: +(music?.gain.value ?? 0).toFixed(3), loop: !!tune?.loop, city: [...playing].map(h => +h.g.gain.value.toFixed(3)), files: [...files.keys()], due: Object.fromEntries(Object.entries(due).map(([k, v]) => [k, +(v - performance.now() / 1000).toFixed(1)])) }; },
  test(name) { due[name] = 0; busy = 0; }, // for testing: play this one next
};
