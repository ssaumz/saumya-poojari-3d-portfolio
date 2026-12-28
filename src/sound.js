// All sound is synthesised, so there is nothing to download.
let ctx, master, amb, timer, mode = 'mumbai', on = true;
const now = () => ctx.currentTime;
function noise(sec) { const b = ctx.createBuffer(1, ctx.sampleRate * sec, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }
function tone(f, t, len, vol, type = 'sine', to) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(master); o.start(t); o.stop(t + len + .05); }
const SCALE = { mumbai: [220, 247.5, 293.3, 330, 366.7, 440, 495], flight: [293.7, 370, 440, 554.4, 587.3], newyork: [220, 261.6, 329.6, 392, 440, 493.9], tunnel: [110, 130.8, 164.8], world: [220, 277.2, 329.6, 415.3, 440, 554.4], jersey: [261.6, 311.1, 392, 466.2, 523.3, 622.3] };
export const sound = {
  start() {
    if (ctx) { ctx.resume(); return; } try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
    master = ctx.createGain(); master.gain.value = on ? .5 : 0; master.connect(ctx.destination);
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), l = ctx.createOscillator(), lg = ctx.createGain(); amb = ctx.createGain(); s.buffer = noise(4); s.loop = true; f.type = 'lowpass'; f.frequency.value = 420; amb.gain.value = .05; l.frequency.value = .11; lg.gain.value = .028; l.connect(lg).connect(amb.gain); s.connect(f).connect(amb).connect(master); s.start(); l.start();
    const step = () => { if (ctx.state === 'running' && !document.hidden) { const S = SCALE[mode], t = now() + .05; if (Math.random() < .8) tone(S[Math.floor(Math.random() * S.length)], t, mode === 'jersey' ? 2.8 : 1.6, .045, 'triangle'); if (Math.random() < .3) tone(S[0] / 2, t, 3.4, .05); } timer = setTimeout(step, 520 + Math.random() * 620); }; step();
  },
  mode(m) { mode = m; },
  toggle(v) { on = v ?? !on; if (master) master.gain.linearRampToValueAtTime(on ? .5 : 0, now() + .15); return on; },
  get on() { return on; },
  meow() { if (!ctx) return; const t = now(), o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = .92 + Math.random() * .2; o.type = 'sawtooth'; o.frequency.setValueAtTime(520 * p, t); o.frequency.linearRampToValueAtTime(780 * p, t + .14); o.frequency.linearRampToValueAtTime(430 * p, t + .55); f.type = 'bandpass'; f.Q.value = 4; f.frequency.setValueAtTime(700, t); f.frequency.linearRampToValueAtTime(1900, t + .18); f.frequency.linearRampToValueAtTime(800, t + .55); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.32, t + .06); g.gain.exponentialRampToValueAtTime(.001, t + .6); o.connect(f).connect(g).connect(master); o.start(t); o.stop(t + .65); },
  fish() { if (ctx) { tone(880, now(), .14, .12); tone(1318, now() + .07, .22, .1); } },
  stamp() { if (ctx) { tone(130, now(), .22, .5, 'sine', 48); tone(60, now() + .01, .2, .3); } },
  jump() { if (ctx) tone(300, now(), .14, .07, 'sine', 520); },
  bounce() { if (ctx) tone(150, now(), .1, .22, 'sine', 80); },
  swish() { if (ctx) [660, 880, 1100].forEach((f, i) => tone(f, now() + i * .07, .3, .1)); },
};
