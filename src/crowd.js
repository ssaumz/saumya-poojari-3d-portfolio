// How people move through a street. Everyone has a preferred line along a pavement and a pace of their own. They look a few
// steps ahead, step round benches, stalls, each other and the cat, slow down behind someone, wait at the kerb for the light,
// stop at a shop window or the railing, and turn on their feet instead of spinning. Positions are kept as (s along, d across) the street.
import { clamp, lerp, smooth } from './kit.js';
import { GAIT_NAMES, strideOf } from './people.js';

// What people wear in each city. The cut of a coat or a sari comes from the city's outfits, its colours are drawn from here, so nobody has a double
const DARK = ['#8a5a3e', '#96664a', '#7a4e36', '#a0704f', '#80523a', '#6f452f'], MIX = [...DARK, '#d0a080', '#e0b494', '#c89878', '#e8c4a6', '#a8765a', '#5a3a28', '#d8ac8a'];
const WEAR = {
  mumbai: { skin: DARK, hair: ['#17110f', '#1c1412', '#120e0d', '#1a1210', '#7d7872'], top: ['#d8d2c4', '#8fa4bc', '#b98a58', '#2f5f6a', '#c25a3a', '#e2ddd0', '#6a7a4a', '#b84a5c', '#d09a32', '#3f6f9a', '#7a3a5a', '#9ab0a0', '#4a5a42'], legs: ['#2f3646', '#26262c', '#4a4238', '#3a3a40', '#5a5248', '#34405a', '#6a6052'], drape: ['#8f2f4c', '#2c5f58', '#b8622a', '#5a3a7a', '#a82f42', '#1f5a8a', '#c08a28', '#3a6a3a'], extra: ['#c98a3a', '#e0c890', '#4a3426', '#2a2c34', '#8a3a4a', '#3a5a6a'] },
  jersey: { skin: MIX, hair: ['#17110f', '#3a2a20', '#5a3a26', '#8a6a3e', '#1c1412', '#8f8a84'], top: ['#2c3444', '#5a2c30', '#3c4a3c', '#8a7050', '#20262e', '#7a7468', '#46586a', '#6a4030', '#9a8a70', '#3a324a', '#2f4a54'], legs: ['#23262e', '#2a2f3c', '#34435c', '#1c1c22', '#3a3632', '#2f3a4e'], extra: ['#8a2a26', '#4a4a50', '#3a4a5a', '#7a2a24', '#5a2a34', '#b08a3a', '#c8c0b0', '#2f5a4a'] },
  newyork: { skin: MIX, hair: ['#17110f', '#3a2a20', '#6a4428', '#a07a48', '#1c1412', '#9a958e'], top: ['#222a38', '#5a2a2a', '#a08c70', '#3a3c42', '#16181e', '#2c4038', '#b0a694', '#443650', '#6e5236', '#566070', '#1c1c20', '#7a3a2a'], legs: ['#23262e', '#2a2c34', '#262a34', '#1c1c22', '#2f3d58', '#3a3632'], extra: ['#7a6a3a', '#23262e', '#8a8478', '#8a6a2a', '#2a2c34', '#a83a2e', '#c8c0b0', '#3a5a6a'] },
};
const dress = (o, W, q) => { const pick = a => a[Math.floor(q() * a.length)], r = { ...o, skin: pick(W.skin), hair: pick(W.hair), top: pick(W.top), body: pick(o.sari ? W.drape : W.legs) }; if (o.sari) r.top = pick(W.drape.filter(c => c !== r.body)); for (const k of ['bag', 'scarf', 'beanie']) if (o[k]) r[k] = pick(W.extra); r.shoe = pick(['#241f20', '#1a1718', '#4a3426', '#2e2a2c', '#8a8680', '#d8d4cc']); return r; };

const { abs, max, min, sin, cos, atan2, PI } = Math, TAU = PI * 2, wrap = a => atan2(sin(a), cos(a)), CELL = 4, BODY = .3, HABIT = { mumbai: { water: .5, stop: [14, 40], stay: [4, 11], pairs: .26 }, jersey: { water: .8, stop: [9, 28], stay: [6, 16], pairs: .46 }, newyork: { water: .3, stop: [26, 80], stay: [3, 7], pairs: .12 } };

export class Crowd {
  // folk: the People that draws them. n: how many walk. q: seeded random numbers
  constructor(w, folk, n, q) {
    this.w = w; this.q = q; this.list = []; this.habit = HABIT[w.id]; this.lo = w.sRange[0] - 10; this.hi = w.sRange[1] + 10; this.obstacles();
    const at = (ln, s) => (typeof ln === 'function' ? ln(s) : ln); this.at = at; this.lanes = { 1: w.lanes.filter(l => at(l, 60) > 0), [-1]: w.lanes.filter(l => at(l, 60) < 0) };
    for (let i = 0; i < n; i++) {
      const o = dress(w.outfits[(i * 3 + Math.floor(i / w.outfits.length)) % w.outfits.length], WEAR[w.id], q), last = this.list[i - 1], pair = i % 2 === 1 && last && !last.mate && q() < this.habit.pairs * 2, robe = o.sari || o.kurta, hurry = w.id === 'newyork' ? .16 : w.id === 'jersey' ? -.08 : 0;
      const gait = GAIT_NAMES[robe ? [5, 6, 7][i % 3] : i % GAIT_NAMES.length], size = (o.long || o.sari || o.kurti ? .92 : .98) + q() * .09, v = pair ? last.v : (robe ? .98 : 1.16) + hurry + q() * .36, p = folk.add(o, 0, 0, 0, 0, gait + (o.bag ? '+' : ''), size, q());
      p.idle = ['stand', 'look', 'phone', 'look'][i % 4]; p.girth = .95 + q() * .13; const side = pair ? last.side : this.lanes[-1].length && q() < this.lanes[-1].length / w.lanes.length ? -1 : 1, L = this.lanes[side], ln = pair ? last.ln : L[Math.floor(q() * L.length)], dir = pair ? last.dir : q() < .5 ? 1 : -1;
      const s = pair ? last.s : lerp(this.lo, this.hi, (i + q() * .9) / n), m = { p, i, side, ln, j: (q() - .5) * .7, dir, v, s, d: at(ln, s), a: dir > 0 ? 0 : PI, sp: v, mode: 'go', t: 8 + q() * 30, stride: strideOf(p.clip) * size, mate: null, eye: q() * 9 }; if (pair) { m.mate = last; last.led = m; m.d += side * .66; } this.list.push(m);
    }
    this.sorted = [...this.list]; for (const m of this.list) { m.d = this.clear(m, m.d); this.show(m, 0); }
  }
  // Everything solid on the pavements, as boxes in street coordinates, sorted into short stretches
  obstacles() {
    const { w } = this, B = (this.cells = new Map()); for (const o of w.colliders) {
      if (o.base > 1.3 || o.top < .22) continue; let s0 = 1e9, s1 = -1e9, d0 = 1e9, d1 = -1e9; for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const X = x * o.w, Z = z * o.d, [s, d] = w.path.locate(o.x + X * o.c + Z * o.s, o.z - X * o.s + Z * o.c); s0 = min(s0, s); s1 = max(s1, s); d0 = min(d0, d); d1 = max(d1, d); }
      if (s1 < this.lo || s0 > this.hi) continue; const b = { s0, s1, d0, d1 }; for (let k = Math.floor(s0 / CELL); k <= Math.floor(s1 / CELL); k++) (B.get(k) || B.set(k, []).get(k)).push(b);
    }
  }
  limits(s, side) { const { w } = this, c = w.road.sec(s); return side > 0 ? [c.r + .5, w.dMax(s) - .3] : [w.dMin(s) + .3, c.l - .5]; }
  // the place nearest to d where a person at s fits between the obstacles from here to s1
  clear(m, d, s1 = m.s, side = m.side, from = m.d) {
    const [lo, hi] = this.limits(m.s, side), a = min(m.s, s1) - BODY, z = max(m.s, s1) + BODY, B = []; for (let k = Math.floor(a / CELL); k <= Math.floor(z / CELL); k++) for (const o of this.cells.get(k) || []) if (o.s0 < z && o.s1 > a && o.d1 + BODY > lo && o.d0 - BODY < hi && !B.includes(o)) B.push(o);
    const free = x => x >= lo - .01 && x <= hi + .01 && !B.some(o => x > o.d0 - BODY && x < o.d1 + BODY); d = clamp(d, lo, hi); if (free(d)) return d;
    let best = null, cost = 1e9; for (const o of B) for (const x of [o.d0 - BODY - .02, o.d1 + BODY + .02]) if (free(x)) { const c = abs(x - d) + .6 * abs(x - from); if (c < cost) { cost = c; best = x; } } return best;
  }
  // the traffic light: seconds until people may walk along the street over side road j, 0 when there is time to cross now
  walkIn(t, node) { const c = (t + node * 4.3) % 20; return c < 3.2 ? 0 : 20 - c; }
  stopHere(m) { // shop windows on one side, the water on the other
    const { w } = this; for (const j of w.nodes) if (abs(m.s - j.s) < j.w + 4.5) return false; for (const j of w.road.sides) if (j.q === m.side && abs(m.s - j.s) < j.w + 1.2) return false; for (const c of w.crossings) if (abs(m.s - c[0]) < 3) return false; if (m.side < 0 && this.q() > this.habit.water) return false;
    m.mode = 'pause'; m.t = lerp(...this.habit.stay, this.q()); const [lo, hi] = this.limits(m.s, m.side), edge = this.clear(m, m.side > 0 ? min(hi, m.d + 1.6) : max(lo, m.d - 2.4)); m.spot = edge ?? m.d; m.face = m.side * (PI / 2) + (this.q() - .5) * .5; m.p.idle = this.q() < .3 ? 'phone' : 'look'; return true;
  }
  update(t, dt, cat) {
    const { w, list, sorted } = this; dt = min(dt, .1); for (let i = 1; i < sorted.length; i++) { const m = sorted[i]; let k = i - 1; while (k >= 0 && sorted[k].s > m.s) { sorted[k + 1] = sorted[k]; k--; } sorted[k + 1] = m; } sorted.forEach((m, i) => (m.k = i));
    for (const m of list) this.step(m, t, dt, cat); for (const m of list) this.show(m, dt);
  }
  step(m, t, dt, cat) {
    const { w, q } = this, L = m.mate; let want = m.v, D, head = null; m.t -= dt; m.eye -= dt;
    if (L) { // someone walking with a friend keeps beside them and stops when they stop
      m.dir = L.dir; m.side = L.side; m.mode = L.mode === 'pause' ? 'pause' : L.mode === 'kerb' ? 'kerb' : 'go'; D = L.d + (m.off ??= m.side * .66); if (D > this.limits(m.s, m.side)[1] || D < this.limits(m.s, m.side)[0]) m.off *= -1; const lag = (L.s - m.s) * m.dir; want = clamp(L.sp + lag * .9, 0, m.v * 1.5); if (abs(lag) > 14) m.s = L.s; if (L.mode !== 'go') { if (abs(lag) < .5 && abs(D - m.d) < .4) { want = 0; head = L.mode === 'pause' ? wrap(L.face - Math.sign(m.off) * .5) : m.dir > 0 ? 0 : PI; m.p.idle = 'talk'; } else want = max(want, .5); }
    } else D = this.at(m.ln, m.s) + m.j;
    if (!L && m.mode === 'go') {
      // side roads: wait at the edge of the pavement until the light lets people cross
      w.nodes.forEach((j, n) => { if (!(j.q || [1]).includes(m.side)) return; const gap = (j.s - m.dir * (j.w + .75 + m.i % 3 * .45) - m.s) * m.dir; if (gap < -.7 || gap > 3) return; if (this.walkIn(t, n) > 0) { want = min(want, Math.sqrt(max(0, gap) * 2.4)); if (gap < .25) { want = 0; m.mode = 'kerb'; m.node = n; m.p.idle = m.i % 3 ? 'look' : 'phone'; } } });
      // now and then somebody crosses to the other pavement
      if (!m.led && !m.done) for (const c of w.crossings) if (abs(m.s - c[0]) < .5 && this.lanes[-m.side].length) { m.done = 12; if (q() < .22) { m.mode = 'over'; m.cross = c; m.ready = false; } }
      if (m.done) m.done = max(0, m.done - dt); if (m.t < 0 && m.mode === 'go') { m.t = lerp(...this.habit.stop, q()); if (abs(this.at(m.ln, m.s) - m.d) < 1) this.stopHere(m); }
      // some stop for a moment to look at a cat that is sitting still
      if (m.eye < 0 && cat.on && cat.still > 1.5) { const ds = (cat.s - m.s) * m.dir, dd = cat.d - m.d; if (ds > .2 && ds < 2 && abs(dd) < 2.2 && abs(dd) > .6) { m.eye = 40 + q() * 60; if (q() < .4) { m.mode = 'pause'; m.t = 3 + q() * 3; m.spot = m.d; m.face = atan2(dd, cat.s - m.s); m.p.idle = q() < .5 ? 'phone' : 'stand'; } } }
    } else if (!L && m.mode === 'kerb') { want = 0; head = m.dir > 0 ? 0 : PI; if (this.walkIn(t, m.node) === 0) { m.mode = 'go'; m.t = max(m.t, 6); } }
    else if (!L && m.mode === 'pause') { D = m.spot; if (abs(D - m.d) < .22 || m.tries > 4) { want = 0; head = m.face; } else { want = min(want, .75); m.tries = (m.tries || 0) + dt; } if (m.t < 0) { m.mode = 'go'; m.tries = 0; m.t = lerp(...this.habit.stop, q()); if (q() < .3) m.dir *= -1; } }
    if (m.mode === 'over') { this.over(m, t, dt); return; }
    // what stands in the way, a few steps ahead
    const see = 1.1 + m.sp * 1.7, way = this.clear(m, D, m.s + m.dir * see); if (way === null) { if (this.clear(m, m.d, m.s + m.dir * .8) === null) { m.stuck = (m.stuck || 0) + dt; want = min(want, .3); if (m.stuck > .6 && !L) { m.dir *= -1; m.stuck = 0; } } } else { D = way; m.stuck = 0; }
    // other people and the cat: keep to the right when meeting, drop back or pass when following
    let shift = 0, near = 9; const right = m.dir, sees = (s, d, vs, r, pal) => { const ds = (s - m.s) * m.dir, dd = d - m.d; if (ds < -.35 || ds > 4.2 || pal) return; const meet = vs * m.dir < .2, gap = r + BODY + .12, dn = d - D; if (abs(dd) > gap && abs(dn) > gap) return; const k = 1 - smooth(1.2, 4.2, ds), side = abs(dd) > .34 ? -Math.sign(dd) : meet ? right : -right; if (meet || vs * m.dir < m.v - .12) shift += side * max(0, gap - side * -dd) * k; if (abs(dd) < r + BODY && ds < near) near = ds - (meet ? .2 : 0); };
    for (const e of [-1, 1]) for (let k = m.k + e; k >= 0 && k < this.sorted.length; k += e) { const o = this.sorted[k]; if (abs(o.s - m.s) > 4.2) break; if (o.side === m.side && o.mode !== 'over') sees(o.s, o.d, o.sp * cos(o.a), BODY, o === L || o.mate === m); }
    for (const v of w.cars) if (v.route && abs(v.dd - m.d) < 1.85) { const g = (v.s - m.s) * m.dir - .75 - BODY; if (g > -.5 && g < 2.2) { want = min(want, max(0, (g - .3) * 1.6)); if (v.why === 'person' && v.v < .1 && (m.yield = (m.yield || 0) + dt) > 3) { (L || m).dir *= -1; m.yield = 0; } } } // a rickshaw across the pavement: let it go first
    if (cat.on) sees(cat.s, cat.d, cat.vs, .26); if (shift && want > 0) { const to = D + clamp(shift, -1, 1); D = this.clear(m, to, m.s + m.dir * 1.2) ?? D; } if (near < 1.1) want = min(want, max(0, (near - .5) * 1.9)); if (near < .6 && want < .1 && m.mode === 'go') { m.jam = (m.jam || 0) + dt; if (m.jam > 1.4) want = .45; } else m.jam = 0;
    // steer: turn toward the line, then walk where the body faces
    const vd = clamp((D - m.d) * 1.15, -.62, .62) * max(m.sp, .5), goal = head ?? (want < .06 ? m.a : atan2(vd, m.dir * max(.35, m.sp * .9))); this.turn(m, goal, want, dt);
    m.s += cos(m.a) * m.sp * dt; m.d += sin(m.a) * m.sp * dt; if (m.s > this.hi) m.s = this.lo; if (m.s < this.lo) m.s = this.hi; this.apart(m, dt, cat);
  }
  turn(m, goal, want, dt) {
    const off = wrap(goal - m.a), rate = clamp(off * 3.4, -3.1, 3.1); m.a = wrap(m.a + rate * dt); m.spin = lerp(m.spin || 0, rate, 1 - Math.exp(-dt * 8)); want *= clamp(1.25 - abs(off) * .85, .12, 1); const dv = want - m.sp; m.sp = max(0, m.sp + clamp(dv, -2.6 * dt, 1.25 * dt));
  }
  // nobody ends up inside anybody else, or inside a wall
  apart(m, dt, cat) {
    const push = (s, d, r) => { const x = m.s - s, y = m.d - d, l = Math.hypot(x, y) || .01; if (l < r) { const k = (r - l) * min(1, dt * 6) / l; m.s += x * k; m.d += y * k; } }; for (const e of [-1, 1]) for (let k = m.k + e; k >= 0 && k < this.sorted.length; k += e) { const o = this.sorted[k]; if (abs(o.s - m.s) > .8) break; push(o.s, o.d, .56); } if (cat.on && cat.low) push(cat.s, cat.d, .5);
    if (m.go) return; for (const o of this.cells.get(Math.floor(m.s / CELL)) || []) if (m.s > o.s0 - .2 && m.s < o.s1 + .2 && m.d > o.d0 - .2 && m.d < o.d1 + .2) { const e = [o.d0 - .2 - m.d, o.d1 + .2 - m.d, o.s0 - .2 - m.s, o.s1 + .2 - m.s], i = e.reduce((b, v, k) => (abs(v) < abs(e[b]) ? k : b), 0), v = clamp(e[i], -dt * 2, dt * 2); if (i < 2) m.d += v; else m.s += v; } if (m.mode === 'over') return; const [lo, hi] = this.limits(m.s, m.side); m.d = clamp(m.d, lo - .25, hi + .25);
  }
  // over the main road on the stripes: to the kerb, look, and across when the cars have to stand
  // a line over the stripes with no pole, bin or planter on it at either kerb
  lineOver(s, half, from, to) { const a = min(from, to) - .5, z = max(from, to) + .5, r = BODY + .05, free = x => !(this.cells.get(Math.floor(x / CELL)) || []).concat(this.cells.get(Math.floor((x + r) / CELL)) || [], this.cells.get(Math.floor((x - r) / CELL)) || []).some(o => x > o.s0 - r && x < o.s1 + r && z > o.d0 && a < o.d1); let ln = s; for (let i = 0; i < 9; i++) { ln = s + (this.q() - .5) * half * (1 + i * .12); if (free(ln)) break; } return ln; }
  over(m, t, dt) {
    const { w, q } = this, [s, half, d0, d1] = m.cross, from = m.side > 0 ? d1 + .35 : d0 - .35, to = m.side > 0 ? d0 - .9 : d1 + .9, ln = m.line ??= this.lineOver(s, half, from, to); let want = m.v, goal;
    if (!m.go) { const x = ln - m.s, y = from - m.d, l = Math.hypot(x, y); if (l > .35) { goal = atan2(y, x); want = min(1, l * 1.6); } else { want = 0; goal = -m.side * PI / 2; m.p.idle = 'look'; const wide = abs(d1 - d0), j = w.nodes.findIndex(n => abs(n.s - s) < n.w + 6), c = j < 0 ? 0 : (t + j * 4.3) % 20, clear = w.cars.every(v => { const g = (s - v.s) * v.dir; return g < -v.L - 1 || g > (j < 0 ? 15 : 5) + v.v * 1.4 || v.v < .15; }); m.wait = (m.wait || 0) + dt; if (clear && (j < 0 || (c > 11.2 && c < max(12.8, 20 - wide / 1.75)))) m.go = true; else if (m.wait > 34) { m.mode = 'go'; m.cross = m.line = null; m.wait = 0; m.done = 20; return; } } }
    else { const left = abs(to - m.d); goal = atan2(to - m.d, clamp(ln - m.s, -.5, .5)); want = max(m.v, abs(d1 - d0) / 8.5);
      if ((m.round || 0) < 4) for (const v of w.cars) if (v.v < .8 && abs(v.at) < 50) { const nose = v.s + v.dir * (v.L + .55), e = (nose - m.s) * v.dir, side = (v.at - m.d) * Math.sign(to - m.d); if (e > 0 && e < 2.2 && side > -1.3 && side < 2.2) { m.round = (m.round || 0) + dt; goal = atan2(Math.sign(to - m.d) * (side < 1.7 && e > .3 ? .25 : .9), v.dir * min(1.6, e + .3)); want *= .8; } } // round the front of a car that stopped on the stripes
      if (left < .3 || (to - m.d) * m.side > 0) { m.side *= -1; const L = this.lanes[m.side]; m.ln = L[Math.floor(q() * L.length)]; m.dir = q() < .5 ? 1 : -1; m.mode = 'go'; m.cross = m.line = null; m.go = false; m.round = 0; m.wait = 0; m.done = 20; m.t = 8 + q() * 20; } }
    this.turn(m, goal, want, dt); m.s += cos(m.a) * m.sp * dt; m.d += sin(m.a) * m.sp * dt; if (!m.go) this.apart(m, dt, { on: false });
  }
  // cars look here for people on the road ahead of them
  onRoad(s, dir, reach, d) { for (const m of this.list) if (m.mode === 'over' && m.go) { const g = (m.s - s) * dir; if (g > 0 && g < reach && abs(m.d - d) < 2.4) return true; } return false; }
  show(m, dt) {
    const { w } = this, p = m.p, full = m.v * .62, walk = max(smooth(.04, full, m.sp), min(.55, abs(m.spin || 0) * .3)); [p.x, p.z] = w.path.pos(m.s, m.d); const y = w.ground(m.s, m.d); p.y = p.y ? lerp(p.y, y, 1 - Math.exp(-dt * 12)) : y; p.ry = w.path.heading(m.s) - m.a; m.k2 = lerp(m.k2 ?? walk, walk, 1 - Math.exp(-dt * 7)); p.still = 1 - m.k2; p.rate = max(m.sp / (m.stride * lerp(.62, 1, m.k2)), abs(m.spin || 0) * .22 * p.still);
  }
}
