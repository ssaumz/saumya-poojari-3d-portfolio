// Vehicles that go somewhere. A route is a line through a few points of the street plan with its corners rounded off. The driver knows how
// sharp each bend is and slows down before it, stops for lights, people, the cat and other traffic, and waits for a gap before crossing a lane.
const { hypot, atan2, sin, cos, min, max, sqrt, abs, sign } = Math, STEP = .3;

// pts: [s, d, radius of the corner there]. holds: { at: [s, d], open(t, w, v) } places where the driver waits until open() says go
export class Route {
  constructor(P, pts, holds = [], height = () => 0) {
    const L = []; // the line in street coordinates, first with its corners, then in even steps
    pts.forEach(([s, d, r], i) => {
      if (!r || !i || i === pts.length - 1) { L.push([s, d]); return; } const [a, b] = pts[i - 1], [e, f] = pts[i + 1], ul = hypot(a - s, b - d), vl = hypot(e - s, f - d), u = [(a - s) / ul, (b - d) / ul], v = [(e - s) / vl, (f - d) / vl], half = Math.acos(max(-1, min(1, u[0] * v[0] + u[1] * v[1]))) / 2, cut = r / Math.tan(half);
      const m = r / sin(half), mx = u[0] + v[0], my = u[1] + v[1], ml = hypot(mx, my), C = [s + mx / ml * m, d + my / ml * m], A = [s + u[0] * cut, d + u[1] * cut], B = [s + v[0] * cut, d + v[1] * cut], a0 = atan2(A[1] - C[1], A[0] - C[0]); let da = atan2(B[1] - C[1], B[0] - C[0]) - a0; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI; const n = Math.ceil(abs(da) * r / STEP); for (let k = 0; k <= n; k++) L.push([C[0] + cos(a0 + da * k / n) * r, C[1] + sin(a0 + da * k / n) * r]);
    });
    this.p = []; let left = 0; for (let i = 1; i < L.length; i++) { const [a, b] = L[i - 1], [e, f] = L[i], l = hypot(e - a, f - b); for (; left < l; left += STEP) { const k = left / l; this.add(P, a + (e - a) * k, b + (f - b) * k, height); } left -= l; }
    for (let round = 0; round < 3; round++) { const q = this.p; for (let i = 2; i < q.length - 2; i++) { q[i].X = (q[i - 2].x + q[i - 1].x + q[i].x + q[i + 1].x + q[i + 2].x) / 5; q[i].Z = (q[i - 2].z + q[i - 1].z + q[i].z + q[i + 1].z + q[i + 2].z) / 5; } for (let i = 2; i < q.length - 2; i++) { q[i].x = q[i].X; q[i].z = q[i].Z; } } // a hand on the wheel turns it gradually
    const n = this.p.length; this.length = 0; this.p.forEach((q, i) => { if (i) this.length += hypot(q.x - this.p[i - 1].x, q.z - this.p[i - 1].z); q.u = this.length; });
    // how fast each spot can be taken: by its bend, then slowing down ahead of it
    for (let i = 0; i < n; i++) { const a = this.p[max(0, i - 4)], b = this.p[i], c = this.p[min(n - 1, i + 4)], t = atan2(c.x - b.x, c.z - b.z) - atan2(b.x - a.x, b.z - a.z), k = i < 4 || i > n - 5 ? 0 : abs(atan2(sin(t), cos(t))) / ((c.u - a.u) / 2); b.v = min(20, sqrt(1.9 / max(k, 1e-4))); }
    for (let i = n - 2; i >= 0; i--) this.p[i].v = min(this.p[i].v, sqrt(this.p[i + 1].v ** 2 + 2 * 1.3 * (this.p[i + 1].u - this.p[i].u)));
    this.holds = holds.map(h => ({ ...h, u: this.p.reduce((a, q) => (hypot(q.s - h.at[0], q.d - h.at[1]) < hypot(a.s - h.at[0], a.d - h.at[1]) ? q : a)).u }));
  }
  add(P, s, d, height) { const [x, z] = P.pos(s, d); this.p.push({ s, d, x, z, y: height(s, d) }); }
  // o: filled with the place u metres along. Before the start and past the end the line goes on straight
  at(u, o = {}) {
    const p = this.p, n = p.length; let i = min(n - 2, max(0, Math.floor(u / this.length * (n - 1)))); while (i > 0 && p[i].u > u) i--; while (i < n - 2 && p[i + 1].u < u) i++; const a = p[i], b = p[i + 1], k = (u - a.u) / (b.u - a.u), q = max(0, min(1, k)); o.x = a.x + (b.x - a.x) * k; o.z = a.z + (b.z - a.z) * k; o.y = a.y + (b.y - a.y) * q; o.s = a.s + (b.s - a.s) * k; o.d = a.d + (b.d - a.d) * k; o.v = a.v + (b.v - a.v) * q; o.way = sign(b.s - a.s) || 1; return o;
  }
}
const A = {}, B = {}, Q = {}, NOSE = 1.25, REAR = .78, AXLE = .92, turn = a => atan2(sin(a), cos(a));
// people: [{ x, z, r }] everything soft on the street, the cat included
export function drive(v, dt, t, w, people) {
  const R = v.route, nose = v.u + NOSE, onMain = abs(v.at) < 50; let gap = 1e3; v.why = '';
  const stop = (g, why) => { if (g < gap) { gap = g; v.why = why; } };
  for (const h of R.holds) { const g = h.u - nose; if (g > -.6 && g < 24 && !h.open(t, w, v)) stop(g, 'hold'); }
  if (onMain) { const g = w.sg.wait(t, v.s, v.dir) - NOSE - .3; if (g > -1.5) stop(g, 'light'); }
  const look = v.v * v.v / 3 + 3.2; for (let k = 0; k < look; k += .55) {
    R.at(nose + k, Q); for (const p of people) if (hypot(p.x - Q.x, p.z - Q.z) < p.r + .78) { stop(k - .7, 'person'); break; }
    for (const o of w.cars) if (o !== v && o.g.scale.x > .3) { /* not one that is still waiting to appear at the end of the street */ const a = o.g.rotation.y, dx = Q.x - o.g.position.x, dz = Q.z - o.g.position.z, side = abs(dx * cos(a) - dz * sin(a)), along = abs(dx * sin(a) + dz * cos(a)); if (side < 1.62 && along < o.L + .5) { stop(k - .8, 'car'); break; } } if (gap < k - 1) break;
  }
  R.at(v.u, A); const want = min(v.v0, A.v, sqrt(max(0, gap) * 2 * 1.5)); const a = (want - v.v) * (want > v.v ? 1.3 : 5); v.a = (v.a || 0) + (max(gap < .5 ? -7 : -3.2, min(1.25, a)) - (v.a || 0)) * (1 - Math.exp(-dt * 9)); v.v = max(0, v.v + v.a * dt); if (gap <= .02) v.v = 0; if (v.v === 0 && v.a < 0) v.a = 0; v.u += v.v * dt;
  if (v.u > R.length - .5) { v.rest = (v.rest ?? 2.5) - dt; v.v = 0; if (v.rest < 0 && !w.cars.some(o => o !== v && o.route === R && o.u < 9)) { v.rest = undefined; v.u = 0; v.v = v.v0 * .7; v.yaw = undefined; } }
  // the rear wheels follow the line and so does the front one, which turns the body the way a real one turns
  R.at(v.u - REAR, A); R.at(v.u + AXLE, B); const yaw = atan2(B.x - A.x, B.z - A.z), rate = v.yaw === undefined ? 0 : turn(yaw - v.yaw) / max(dt, .001); v.yaw = yaw; R.at(v.u + AXLE + .5, Q); const aim = turn(atan2(Q.x - B.x, Q.z - B.z) - yaw); v.steer = (v.steer || 0) + (aim * 1.5 - (v.steer || 0)) * (1 - Math.exp(-dt * 10)); v.lean = (v.lean || 0) + (max(-.07, min(.07, rate * v.v * .022)) - (v.lean || 0)) * (1 - Math.exp(-dt * 5)); v.dip = (v.dip || 0) + (max(-.03, min(.03, -v.a * .009)) - (v.dip || 0)) * (1 - Math.exp(-dt * 6));
  const k = REAR / (REAR + AXLE); v.g.position.set(A.x + (B.x - A.x) * k, A.y + (B.y - A.y) * k + sin(t * 23 + v.u) * .004 * min(1, v.v + .3), A.z + (B.z - A.z) * k); v.g.rotation.set(v.dip, yaw, v.lean, 'YXZ');
  R.at(v.u, Q); v.s = Q.s; v.dd = Q.d; v.dir = Q.way; v.cross = abs(B.d - A.d) > .35 * abs(B.s - A.s); v.at = Q.d < 4.5 && Q.s > -69 ? Q.d : 1e3; /* on the main road until the tail has left it */ return min(v.u, R.length - v.u);
}
