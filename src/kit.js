// World-building kit: everything static is merged into a few meshes, so a whole street costs a handful of draw calls.
import * as THREE from './three.js';
import { LAYER, surface, windowMat, leafMat, sway, U } from './materials.js';
import { cell } from './facade.js';

export const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

const cache = {}, unit = (k, f) => cache[k] || (cache[k] = lighter(f()));
// A second, lighter list of triangles over the same points, for when a shape is far enough away that nobody can tell. off: how far the outline
// then strays, for a shape of radius 1. Round shapes keep every other side
function lighter(g) {
  const q = g.parameters, I = [], half = n => { const h = Math.max(3, n >> 1); return Array.from({ length: h + 1 }, (_, i) => Math.round(i * n / h)); }, quads = (A, B, at) => { for (let i = 1; i < A.length; i++) for (let j = 1; j < B.length; j++) at(A[i - 1], A[i], B[j - 1], B[j]); }; let n;
  if (g.type === 'CylinderGeometry' && q.radialSegments > 5) {
    n = q.radialSegments; const K = half(n), w = n + 1; quads([0, 1], K, (y, v, x, u) => I.push(y * w + x, v * w + x, y * w + u, v * w + x, v * w + u, y * w + u));
    let at = w * 2; for (const [r, top] of [[q.radiusTop, 1], [q.radiusBottom, 0]]) if (r > 0) { for (let i = 1; i < K.length; i++) { const a = at + n + K[i - 1], b = at + n + K[i]; top ? I.push(a, b, at + K[i - 1]) : I.push(b, a, at + K[i - 1]); } at += n * 2 + 1; }
  } else if (g.type === 'SphereGeometry') { n = q.widthSegments; const w = n + 1, H = q.heightSegments, R = half(H); quads(R, half(n), (y, v, x, u) => { if (y) I.push(y * w + u, y * w + x, v * w + u); if (v < H || q.thetaLength < 3) I.push(y * w + x, v * w + x, v * w + u); }); }
  else if (g.type === 'TorusGeometry') { n = q.tubularSegments; const w = n + 1; quads(half(q.radialSegments), half(n), (j, l, i, k) => I.push(w * l + i, w * j + i, w * l + k, w * j + i, w * j + k, w * l + k)); }
  else if (g.type === 'LatheGeometry') { n = q.segments; const P = q.points.length; quads(half(n), [...q.points.keys()], (i, k, j, l) => I.push(i * P + j, k * P + j, i * P + l, k * P + l, i * P + l, k * P + j)); }
  if (n) g.light = { I, off: 1 - Math.cos(Math.PI / Math.max(3, n >> 1)) }; return g;
}
// The same for any other shape: points closer together than h that face the same way become one
function merged(g, h) {
  const P = g.attributes.position.array, N = g.attributes.normal.array, A = g.index?.array || Array.from({ length: P.length / 3 }, (_, i) => i), cells = new Map(), to = new Int32Array(P.length / 3), I = [];
  for (let i = 0; i < to.length; i++) { const a = i * 3, k = [0, 1, 2].map(j => Math.round(P[a + j] / h)).join(), L = cells.get(k) || cells.set(k, []).get(k), same = L.find(j => N[a] * N[j * 3] + N[a + 1] * N[j * 3 + 1] + N[a + 2] * N[j * 3 + 2] > .72); if (same === undefined) L.push(i); to[i] = same ?? i; }
  for (let i = 0; i < A.length; i += 3) { const a = to[A[i]], b = to[A[i + 1]], c = to[A[i + 2]]; if (a !== b && b !== c && a !== c) I.push(a, b, c); } g.light = { I, off: 0 }; return g;
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _v = new THREE.Vector3(), _n = new THREE.Matrix3(), _c = new THREE.Color();
const _l = new THREE.Matrix4(), _nl = new THREE.Matrix3(), _ry = new THREE.Matrix4(); let _seed = 1; const _rs = () => { _seed = (_seed * 16807) % 2147483647; return _seed / 2147483647; };
const tints = new Map(), tint = c => { let q = tints.get(c); if (!q) { _c.set(c); tints.set(c, q = [_c.r, _c.g, _c.b]); } return q; };

// Numbers for the graphics card, in a list that grows in place
class List {
  constructor(A = Float32Array) { this.a = new A(256); this.n = 0; }
  room(k) { if (this.n + k > this.a.length) { const b = new this.a.constructor(Math.max(this.a.length * 2, this.n + k)); b.set(this.a); this.a = b; } return this.a; }
  push(...v) { this.room(v.length).set(v, this.n); this.n += v.length; }
  done() { return this.a.slice(0, this.n); }
}
// i holds the triangles in three groups by the size of the shape they belong to: large, small, tiny. two: the shapes that also have a lighter version
const bag = () => ({ p: new List(), n: new List(), c: new List(), u: new List(), mt: new List(), t: new List(), i: [0, 1, 2].map(() => new List(Uint32Array)), two: [[], [], []] });
const SMALL = .95, TINY = .32, STRAY = .024; // metres
// Small shapes are only drawn up close, where they are more than a few pixels tall: how far away their tile may be, for small and tiny
export const phone = typeof matchMedia !== 'undefined' && matchMedia('(pointer:coarse)').matches;
export const REACH = phone ? [0, 85, 40] : [0, 170, 80], LIGHT = phone ? 14 : 22; // and from where on the lighter version of a tile is drawn
// Once the graphics card has the numbers, the copy in memory is let go
export const drop = function () { this.array = null; };
const attr = (l, k) => new THREE.BufferAttribute(l.done(), k).onUpload(drop);
// Directions and colours fit in 16 bits a number, in groups of four: a quarter less memory for a corner, with no difference to be seen
const facing = l => { const n = l.n / 3, a = l.a, v = new Int16Array(n * 4); for (let i = 0, j = 0, k = 0; i < n; i++, k++) for (let q = 0; q < 3; q++) v[k++] = a[j++] * 32767; return new THREE.BufferAttribute(v, 4, true).onUpload(drop); };
const colour = (g, l, mt) => { // the fourth number says what it is made of
  if (!mt) for (let i = 0; i < l.n; i++) if (l.a[i] > 1) { g.setAttribute('color', attr(l, 3)); return; } // a light brighter than white
  const n = l.n / 3, a = l.a, m = mt?.a, v = new Uint16Array(n * 4); for (let i = 0, j = 0, k = 0; i < n; i++) { for (let q = 0; q < 3; q++) v[k++] = Math.min(1, a[j++]) * 65535; v[k++] = m ? m[i] * 1024 : 0; }
  const b = new THREE.InterleavedBuffer(v, 4).onUpload(drop); g.setAttribute('color', new THREE.InterleavedBufferAttribute(b, 3, 0, true)); if (m) g.setAttribute('mat', new THREE.InterleavedBufferAttribute(b, 1, 3));
};
// Lights of the same strength share their material
const lights = new Map(), light = (k, v) => { let m = lights.get(k + v); if (!m) lights.set(k + v, m = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color().setScalar(v), ...(k === 'glow' ? { side: THREE.DoubleSide } : { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, polygonOffset: true, polygonOffsetFactor: -2 }) })); return m; };

// One lettering style for each city, used by its signs, screens and headings: hand-painted railway boards for Mumbai, clean geometric
// capitals for New Jersey, a high-contrast magazine face for New York. '$' stands for the size.
export const FACE = { mumbai: '400 $px "Yatra One", "Mukta", sans-serif', jersey: '600 $px "Jost", "Mukta", sans-serif', newyork: '400 $px "Abril Fatface", "Mukta", serif' };
// A box, or one without the faces nobody sees: a facade has no underside, and a wall under a roof no top either
const box = n => unit('box' + n, () => { let g = new THREE.BoxGeometry(1, 1, 1); if (n < 12) { const keep = [...g.index.array].filter((_, i) => { const f = Math.floor(i / 6); return f !== 3 && (n > 8 || f !== 2); }), ids = [...new Set(keep)], pick = (a, k) => new THREE.Float32BufferAttribute(ids.flatMap(i => [...a.array.slice(i * k, i * k + k)]), k), q = new THREE.BufferGeometry(); q.setAttribute('position', pick(g.attributes.position, 3)); q.setAttribute('normal', pick(g.attributes.normal, 3)); q.setIndex(keep.map(i => ids.indexOf(i))); g = q; } g.box = true; return g; });
export class Builder {
  // map: the light version of a city for the view from above. Everything too small to see from there is left out
  constructor({ face = FACE.jersey, map = false, off = false } = {}) { this.face = face; this.map = map; this.off = off; this.L = { matte: bag(), glow: bag(), pool: bag(), win: bag(), leaf: bag() }; this.m = new THREE.Matrix4(); this.stack = []; this.signs = []; this.posters = []; this.colliders = []; this.canopies = []; this.halos = []; this.folk = []; this.kind = 'matte'; this.mat = 'plaster'; }
  as(mat, fn) { const m = this.mat; this.mat = mat; fn(); this.mat = m; return this; }
  at(x, y, z, ry, fn) { this.stack.push(this.m.clone()); this.m.multiply(_ry.makeRotationY(ry || 0).setPosition(x, y, z)); fn(); this.m = this.stack.pop(); return this; }
  geo(g, x, y, z, sx, sy, sz, color, o = {}) {
    if (this.off) return this; const kind = o.kind || this.kind, matte = kind === 'matte'; g.boundingBox || g.computeBoundingBox(); const B = g.boundingBox, W = (B.max.x - B.min.x) * Math.abs(sx), H = (B.max.y - B.min.y) * Math.abs(sy), D = (B.max.z - B.min.z) * Math.abs(sz), long = Math.max(W, H, D), size = Math.min(long, 6 * (W + H + D - long - Math.min(W, H, D))); if (this.map && size < (matte ? 1.6 : 1)) return this; // a long thin thing, like a wire, counts as small
    const L = this.L[kind], P = g.attributes.position.array, N = g.attributes.normal.array, I = g.index?.array, base = L.p.n / 3, len = P.length, count = len / 3;
    _l.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), _s.set(sx, sy, sz)); _nl.getNormalMatrix(_l); _m.multiplyMatrices(this.m, _l); _n.getNormalMatrix(_m);
    const M = _m.elements, Q = _n.elements, l = _l.elements, q = _nl.elements, C = tint(color), T = o.top && tint(o.top), name = o.mat || (color === '#e8ecff' ? 'snow' : this.mat), tall = LAYER[name] > 19 && LAYER[name] < 40, sd = tall ? Math.round((o.seed ?? _rs()) * 993) / 1024 : 0, layer = LAYER[name] + sd, even = !matte || o.flat;
    let ou = o.uv ? o.uv[0] : 0, ov = o.uv ? o.uv[1] : 0, across, high; const whole = tall && g.box && !o.uv; // a facade has whole windows only, from corner to corner
    if (whole) { const [cw, ch] = cell(name, sd), fit = (len, c) => Math.max(1, Math.round(len / c)) * c; across = [fit(sx, cw), fit(sz, cw), cw * 48]; high = fit(sy, ch); }
    const p = L.p.room(len), n = L.n.room(len), c = L.c.room(len), u = matte && L.u.room(count * 2), mt = matte && L.mt.room(count); let w = L.p.n, uw = L.u.n;
    for (let i = 0; i < len; i += 3, w += 3) {
      const a = P[i], b = P[i + 1], d = P[i + 2], e = N[i], f = N[i + 1], h = N[i + 2], t = clamp(b + .5, 0, 1), k = even ? 1 : .84 + .16 * t;
      p[w] = M[0] * a + M[4] * b + M[8] * d + M[12]; p[w + 1] = M[1] * a + M[5] * b + M[9] * d + M[13]; p[w + 2] = M[2] * a + M[6] * b + M[10] * d + M[14];
      const nx = Q[0] * e + Q[3] * f + Q[6] * h, ny = Q[1] * e + Q[4] * f + Q[7] * h, nz = Q[2] * e + Q[5] * f + Q[8] * h, r = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1); n[w] = nx * r; n[w + 1] = ny * r; n[w + 2] = nz * r;
      if (T) { c[w] = (C[0] + (T[0] - C[0]) * t) * k; c[w + 1] = (C[1] + (T[1] - C[1]) * t) * k; c[w + 2] = (C[2] + (T[2] - C[2]) * t) * k; } else { c[w] = C[0] * k; c[w + 1] = C[1] * k; c[w + 2] = C[2] * k; }
      if (matte) { // the texture is laid on from the side the shape faces
        if (g.auv) { u[uw++] = g.auv[i / 3 * 2]; u[uw++] = g.auv[i / 3 * 2 + 1]; continue; }
        const ax = Math.abs(q[0] * e + q[3] * f + q[6] * h), ay = Math.abs(q[1] * e + q[4] * f + q[7] * h), az = Math.abs(q[2] * e + q[5] * f + q[8] * h), up = ay > ax && ay > az, X = !up && ax > az ? l[2] * a + l[6] * b + l[10] * d + l[14] : l[0] * a + l[4] * b + l[8] * d + l[12];
        if (whole && !up) { const side = ax > az; u[uw++] = ((side ? d : a) + .5) * across[side ? 1 : 0] + across[2] * ((side ? 1 : 0) + (e + h < 0 ? 2 : 0)); u[uw++] = (b + .5) * high; continue; }
        u[uw++] = X + ou; u[uw++] = (up ? l[2] * a + l[6] * b + l[10] * d + l[14] : l[1] * a + l[5] * b + l[9] * d + l[13]) + ov; }
    }
    if (matte) { mt.fill(layer, L.mt.n, L.mt.n + count); L.mt.n += count; L.u.n = uw; } L.p.n = L.n.n = L.c.n = w;
    const level = !matte || size >= SMALL ? 0 : size < TINY ? 2 : 1, light = matte && !this.map && g.light; if (light && light.off * Math.max(Math.abs(sx), Math.abs(sy) * (g.type === 'SphereGeometry' ? 1 : 0), Math.abs(sz)) * (o.loose ? .2 : 1) < STRAY) { L.two[level].push([base, I, light.I, M[12], M[14]]); return this; }
    const G = L.i[level], k = I ? I.length : count, J = G.room(k); let j = G.n; if (I) for (let i = 0; i < k; i++) J[j++] = base + I[i]; else for (let i = 0; i < k; i++) J[j++] = base + i; G.n = j; return this;
  }
  // a pane of glass with a room behind it
  win(x, y, z, w, h, color, o = {}) {
    if (this.off) return this;
    const L = this.L.win, base = L.p.n / 3, ry = o.ry || 0, cx = Math.cos(ry), sx = Math.sin(ry), sd = o.seed ?? _rs(), C = tint(color), k = Math.max(...C) < .16 ? 0 : o.lit ?? 1;
    _n.getNormalMatrix(this.m); const n = _v.set(sx, 0, cx).applyMatrix3(_n).normalize().toArray(), t = _v.set(cx, 0, -sx).applyMatrix3(_n).normalize().toArray();
    for (const [a, b] of [[-.5, 0], [.5, 0], [.5, 1], [-.5, 1]]) { _v.set(x + a * w * cx, y + b * h, z - a * w * sx).applyMatrix4(this.m); L.p.push(_v.x, _v.y, _v.z); L.n.push(...n); L.t.push(...t); L.u.push(a + .5, b, w, h); L.c.push(C[0] * k, C[1] * k, C[2] * k, sd); }
    L.i[0].push(base, base + 1, base + 2, base, base + 2, base + 3); return this;
  }
  // foliage card. cell: 0 broadleaf, 1 palm, 2 snowy pine, 3 feathery. pts: strip of [left, right] pairs
  leaf(cell, pts, n, color) {
    const L = this.L.leaf, base = L.p.n / 3, C = Array.isArray(color) ? color : tint(color); _n.getNormalMatrix(this.m); pts.forEach(([a, b], i) => { const u = (cell + .01 + .98 * i / (pts.length - 1)) / 4; for (const [q, v] of [[a, 0.01], [b, .99]]) { _v.set(...q).applyMatrix4(this.m); L.p.push(_v.x, _v.y, _v.z); const nn = Array.isArray(n[0]) ? n[i] : n; _v.set(...nn).applyMatrix3(_n).normalize(); L.n.push(_v.x, _v.y, _v.z); L.u.push(u, v); L.c.push(...C); } if (i) L.i[0].push(base + i * 2 - 2, base + i * 2 - 1, base + i * 2, base + i * 2 - 1, base + i * 2 + 1, base + i * 2); }); return this;
  }
  // y is always the underside, so things stack naturally
  box(x, y, z, w, h, d, c, o) { if (o?.rx && w > 1 && d > .9 && y > 1.7 && (o.mat || this.mat) === 'cloth') this.canopy(x, y, z, w, d, Math.abs(Math.sin(o.rx)) * d / 2); return this.geo(box(o?.sides ? 8 : o?.sides === false || LAYER[o?.mat || this.mat] > 19 ? 10 : 12), x, y + h / 2, z, w, h, d, c, o); } // sides: true for the walls alone, false for all but the underside
  cyl(x, y, z, r, h, c, o = {}) { const n = this.map ? Math.min(o.n || 14, 7) : o.n || 14, t = o.rt ?? 1; return this.geo(unit('c' + n + '_' + t, () => new THREE.CylinderGeometry(t, 1, 1, n)), x, y + h / 2, z, r, h, o.rz2 || r, c, o); }
  ball(x, y, z, r, c, o = {}) { const n = this.map ? 9 : o.n || 14; return this.geo(o.dome ? unit('d' + n, () => new THREE.SphereGeometry(1, n, Math.ceil(n * .42), 0, 6.2832, 0, 1.95)) : unit('s' + n, () => new THREE.SphereGeometry(1, n, Math.ceil(n * .7))), x, y, z, r * (o.sx || 1), r * (o.sy || 1), r * (o.sz || 1), c, o); }
  rock(x, y, z, r, c, o = {}) { return this.geo(unit('i', () => new THREE.IcosahedronGeometry(1, 1)), x, y, z, r * (o.sx || 1), r * (o.sy || 1), r * (o.sz || 1), c, o); }
  ring(x, y, z, r, t, c, o = {}) { const a = o.arc || 1, k = 'r' + (t / r).toFixed(2) + a; return this.geo(unit(k, () => new THREE.TorusGeometry(1, t / r, 8, 28, Math.PI * 2 * a)), x, y, z, r, r, r, c, o); }
  roof(x, y, z, w, h, d, c, o) { // gable, ridge along x
    return this.geo(unit('roof', () => { const s = new THREE.Shape(); s.moveTo(-.5, -.5); s.lineTo(.5, -.5); s.lineTo(0, .5); const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }); g.translate(0, 0, -.5); g.rotateY(Math.PI / 2); return g; }), x, y + h / 2, z, w, h, d, c, o);
  }
  arch(x, y, z, w, h, d, c, o = {}) { // solid arched slab: rectangle + half circle
    return this.geo(unit('arch' + (h / w).toFixed(2), () => { const r = .5, s = new THREE.Shape(), k = h / w; s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, k - r); s.absarc(0, k - r, r, 0, Math.PI); s.lineTo(-r, 0); return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, curveSegments: 18 }).translate(0, 0, -.5); }), x, y, z, w, w, d, c, { flat: true, ...o });
  }
  archwall(x, y, z, w, h, d, ow, oh, c, o = {}) { // wall with an arched opening
    return this.geo(unit(['aw', w, h, ow, oh].join(), () => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(-ow / 2, 0); s.lineTo(-ow / 2, oh - ow / 2); s.absarc(0, oh - ow / 2, ow / 2, Math.PI, 0, true); s.lineTo(ow / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, curveSegments: 14 }).translate(0, 0, -.5); }), x, y, z, 1, 1, d, c, { flat: true, ...o });
  }
  bar(a, b, r, c, o = {}) { // cylinder between two points
    const n = this.map ? 4 : o.n || 6, A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), l = d.length(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), e = new THREE.Euler().setFromQuaternion(q, 'YXZ'), m = A.add(B).multiplyScalar(.5);
    return this.geo(unit('bar' + n, () => new THREE.CylinderGeometry(1, 1, 1, n)), m.x, m.y, m.z, r, l, r, c, { ...o, rx: e.x, ry: e.y, rz: e.z });
  }
  pane(x, y, z, w, h, c, o = {}) { if (w * h > .7 && !o.kind && !o.rx && !o.rz && !o.glow) return this.win(x, y, z, w, h, c, o); return this.geo(unit('pane', () => new THREE.PlaneGeometry(1, 1)), x, y + h / 2, z, w, h, 1, c, { kind: 'glow', ...o }); }
  pool(x, z, r, c, y = .06) { // painted light on the ground
    const g = unit('disc', () => { const n = 24, p = [0, 0, 0], N = [0, 1, 0], i = []; for (let k = 0; k <= n; k++) { const a = k / n * 6.2832; p.push(Math.sin(a), 0, Math.cos(a)); N.push(0, 1, 0); if (k) i.push(0, k, k + 1); } const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); b.setIndex(i); return b; });
    const c_ = this.L.pool.c, s = c_.n; this.geo(g, x, y, z, r, 1, r, c, { kind: 'pool' }); c_.a.fill(0, s + 3, c_.n); return this;
  }
  halo(x, y, z, size, c) { if (this.off || (this.map && size < 3)) return this; _v.set(x, y, z).applyMatrix4(this.m); this.halos.push([_v.x, _v.y, _v.z, size, c]); return this; }
  lamp(x, y, z, c, size = 3, r = 4) { this.halo(x, y, z, size, c); return this; }
  canopy(x, y, z, w, d, rise) { // an awning over the pavement: the camera has to stay below it
    _v.set(x, y, z).applyMatrix4(this.m); const a = Math.atan2(this.m.elements[8], this.m.elements[0]); this.canopies.push({ x: _v.x, z: _v.z, c: Math.cos(a), s: Math.sin(a), w: w / 2 + .15, d: d / 2 + .15, base: _v.y - rise - .2, top: _v.y + rise + .1 });
  }
  solid(x, z, w, d, top, base = 0) { // something the cat bumps into, or can stand on
    _v.set(x, 0, z).applyMatrix4(this.m); const y0 = this.m.elements[13], a = Math.atan2(this.m.elements[8], this.m.elements[0]);
    this.colliders.push({ x: _v.x, z: _v.z, c: Math.cos(a), s: Math.sin(a), w: w / 2, d: d / 2, top: y0 + top, base: y0 + base }); return this;
  }
  // Lettering. All the signs of a street are painted onto shared sheets and drawn together
  sign(text, x, y, z, w, h, o = {}) {
    if (this.map) return w * h > 5 && o.bg ? this.pane(x, y, z, w, h, o.bg, { glow: 1, rx: o.rx, ry: o.ry }) : this;
    const k = Math.min(110 * clamp(1.27 - (y + this.m.elements[13]) * .06, .5, 1), 1024 / w, 560 / Math.sqrt(w * h)); /* the higher up, the farther away it is read from */ _m.compose(_p.set(x, y + h / 2, z), _q.setFromEuler(_e.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), _s.set(w, h, 1)).premultiply(this.m);
    this.signs.push({ lines: Array.isArray(text) ? text : [text], o, W: Math.round(w * k), H: Math.round(h * k), at: [[-.5, .5], [.5, .5], [-.5, -.5], [.5, -.5]].map(([a, b]) => _v.set(a, b, 0).applyMatrix4(_m).toArray()) }); return this;
  }
  poster(tex, x, y, z, w, h, o = {}) { // a picture or an animated screen
    if (this.map) return null; const m = new THREE.Mesh(unit('pane', () => new THREE.PlaneGeometry(1, 1)), new THREE.MeshBasicMaterial({ map: tex, transparent: !!o.clear, color: new THREE.Color().setScalar((o.lit ?? .85) * (o.neon ? 2.2 : 1)), side: o.double ? THREE.DoubleSide : THREE.FrontSide }));
    _m.compose(_p.set(x, y + h / 2, z), _q.setFromEuler(_e.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), _s.set(w, h, 1)).premultiply(this.m); m.applyMatrix4(_m); this.posters.push(m); tex.at = m.position; return m;
  }
  build(o = {}) {
    const g = new THREE.Group();
    for (const k in this.L) {
      const L = this.L[k], matte = k === 'matte'; if (!L.p.n) continue; const b = new THREE.BufferGeometry(); let m; b.setAttribute('position', attr(L.p, 3)); b.setAttribute('normal', facing(L.n));
      if (matte) { colour(b, L.c, L.mt); b.setAttribute('auv', attr(L.u, 2)); m = surface(); }
      else if (k === 'win') { b.setAttribute('wuv', attr(L.u, 4)); b.setAttribute('wtan', facing(L.t)); b.setAttribute('wcol', attr(L.c, 4)); m = windowMat(); }
      else if (k === 'leaf') { colour(b, L.c); b.setAttribute('uv', attr(L.u, 2)); m = leafMat(); }
      else { colour(b, L.c); m = light(k, k === 'glow' ? o.glow ?? 1.7 : .42); }
      if (matte) for (const q of [2, 1]) if (o.whole || L.i[q].n + L.two[q].reduce((a, t) => a + t[1].length, 0) < 900) { L.two[q - 1].push(...L.two[q]); L.two[q] = []; const to = L.i[q - 1], n = L.i[q].n; to.room(n).set(L.i[q].a.subarray(0, n), to.n); to.n += n; L.i[q].n = 0; } // too little to be worth its own draw
      const P = L.p.a; L.i.forEach((I, level) => { const two = L.two[level], all = I.n + two.reduce((a, t) => a + t[1].length, 0); if (all) for (const q of tiles(b, I.a.subarray(0, I.n), P, all > (this.map ? 120000 : level ? 30000 : 90000), this.map ? 2 : 1, two)) {
        const mesh = new THREE.Mesh(q, m); if (matte || k === 'leaf') { mesh.castShadow = o.cast !== false && level < (phone ? 1 : 2); mesh.receiveShadow = true; } if (k === 'leaf' && mesh.castShadow) mesh.customDepthMaterial = leafDepth(); if (k === 'pool') mesh.renderOrder = 2; if ((matte && !level) || k === 'glow') mesh.layers.enable(1); if (k === 'win') mesh.layers.enable(2); if (level) mesh.userData.reach = REACH[level]; g.add(mesh); if (!level) g[k] = mesh; } }); this.L[k] = null;
    }
    if (this.signs.length) lettering(this.signs, this.face, g); for (const s of this.posters) { s.layers.enable(2); g.add(s); }
    if (this.halos.length) g.add(halos(this.halos));
    return g;
  }
}

// Paints signs side by side onto sheets of up to 2048 pixels, tallest first
const WIDEST = 2048, GAP = 6;
function lettering(signs, face, group) {
  const same = new Map(), list = []; for (const s of signs) { const { at, o: { lit, neon, rx, ry, rz, double, ...look }, ...rest } = s, k = JSON.stringify([rest, look]), q = same.get(k); q ? (s.twin = q) : (same.set(k, s), list.push(s)); } list.sort((a, b) => b.H - a.H); // the same words in the same style are painted once
  const pages = [], SHEET = Math.min(WIDEST, 2 ** Math.ceil(Math.log2(Math.max(Math.max(...list.map(s => s.W + GAP * 2)), Math.sqrt(list.reduce((a, s) => a + (s.W + GAP * 2) * (s.H + GAP * 2), 0)) * 1.2)))); let x = 0, y = 0, row = 0, page = null;
  for (const s of list) { if (x + s.W + GAP * 2 > SHEET) { x = 0; y += row; row = 0; } if (!page || y + s.H + GAP * 2 > WIDEST) { pages.push(page = []); x = y = row = 0; } s.x = x + GAP; s.y = y + GAP; x += s.W + GAP * 2; row = Math.max(row, s.H + GAP * 2); page.push(s); }
  for (const page of pages) {
    const c = document.createElement('canvas'), H = page === pages.at(-1) ? Math.min(WIDEST, 2 ** Math.ceil(Math.log2(Math.max(...page.map(s => s.y + s.H + GAP))))) : WIDEST; c.width = SHEET; c.height = H; const g = c.getContext('2d'); for (const s of page) { g.save(); g.translate(s.x, s.y); letter(g, s, face); g.restore(); }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.onUpdate = () => { c.width = c.height = 1; tex.onUpdate = null; };
    for (const clear of [false, true]) { const L = signs.filter(s => (s.o.bg === null) === clear && page.includes(s.twin || s)); if (!L.length) continue; const p = [], u = [], q = [], I = []; for (const s of L) { const a = p.length / 3, k = (s.o.lit ?? .85) * (s.o.neon ? 2.2 : 1), z = s.twin || s, l = z.x / SHEET, r = (z.x + z.W) / SHEET, t = 1 - z.y / H, d = 1 - (z.y + z.H) / H; for (const v of s.at) { p.push(...v); q.push(k, k, k); } u.push(l, t, r, t, l, d, r, d); I.push(a, a + 2, a + 1, a + 2, a + 3, a + 1); if (s.o.double) I.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
      const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); b.setAttribute('color', new THREE.Float32BufferAttribute(q, 3)); b.setIndex(I); const m = new THREE.Mesh(b, new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, transparent: clear })); m.layers.enable(2); group.add(m); }
  }
}
function letter(g, { lines, o, W, H }, face) {
  if (o.bg !== null) { g.fillStyle = o.bg || '#24282c'; g.fillRect(-GAP + 1, -GAP + 1, W + GAP * 2 - 2, H + GAP * 2 - 2); } // a little past the edge, so neighbours never show when it is seen small
  if (o.border) { g.strokeStyle = o.border; g.lineWidth = H * .05; g.strokeRect(H * .07, H * .07, W - H * .14, H * .86); }
  g.textAlign = 'center'; g.textBaseline = 'middle'; const lh = H * (o.border ? .8 : .9) / lines.length, sizes = lines.map((t, i) => { let f = lh * (o.scale?.[i] || .8); const font = v => `${o.font || face}`.replace('$', v); g.font = font(f); const mw = W * .88, tw = g.measureText(t).width; if (tw > mw) f *= mw / tw; return [font(f), f]; });
  const total = sizes.reduce((s, [, f]) => s + f * 1.02, 0); let yy = H / 2 - total / 2;
  lines.forEach((t, i) => { const [font, f] = sizes[i]; g.font = font; g.fillStyle = o.colors?.[i] || o.color || '#fff'; g.fillText(t, W / 2, yy + f * .58); yy += f * 1.02; });
}

// Splits a long street into tiles that share their vertices, so the parts that are off screen are skipped
function tiles(b, I, P, split, k, two = []) {
  const make = (index, x) => { const g = new THREE.BufferGeometry(); for (const n in b.attributes) g.setAttribute(n, b.attributes[n]); g.setIndex(new THREE.BufferAttribute(index, 1).onUpload(drop)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3((x[0] + x[3]) / 2, (x[1] + x[4]) / 2, (x[2] + x[5]) / 2), Math.hypot(x[3] - x[0], x[4] - x[1], x[5] - x[2]) / 2); return g; };
  const ids = new Map(), out = [], at = (x, z) => { const key = split ? Math.floor(z / (34 * k)) * 4096 + Math.floor((x + 1000) / (60 * k)) : 0; let q = ids.get(key); if (!q) { ids.set(key, q = { n: 0, i: 0, full: 0, light: 0, w: 0, two: [], x: [1e9, 1e9, 1e9, -1e9, -1e9, -1e9] }); out.push(q); } return q; }, grow = (x, i) => { i *= 3; for (let j = 0; j < 3; j++) { const v = P[i + j]; if (v < x[j]) x[j] = v; if (v > x[j + 3]) x[j + 3] = v; } };
  for (let i = 0; i < I.length; i += 3) at(P[I[i] * 3], P[I[i] * 3 + 2]).n += 3; // a shape with two versions stays whole, in the tile of its middle
  for (const t of two) { const q = at(t[3], t[4]); q.two.push(t); q.full += t[1].length; q.light += t[2].length; }
  for (const q of out) { q.a = new Uint32Array(q.n + q.full); if (q.full - q.light > 600 && q.full - q.light > q.a.length * .12) q.b = new Uint32Array(q.n + q.light); }
  for (let i = 0; i < I.length; i += 3) { const q = at(P[I[i] * 3], P[I[i] * 3 + 2]); for (let j = 0; j < 3; j++) { const v = I[i + j]; q.a[q.i++] = v; grow(q.x, v); } }
  return out.map(q => { let n = q.i, m = q.i; if (q.b) q.b.set(q.a.subarray(0, n)); for (const [base, A, B] of q.two) { for (let i = 0; i < A.length; i++) { const v = base + A[i]; q.a[n++] = v; grow(q.x, v); } if (q.b) for (let i = 0; i < B.length; i++) q.b[m++] = base + B[i]; }
    const g = make(q.a, q.x); if (q.b) { g.light = make(q.b, q.x); g.light.full = g; } return g; });
}

let _ld; const leafDepth = () => { if (!_ld) { _ld = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: leafMat().map, alphaTest: .42 }); _ld.onBeforeCompile = sway; } return _ld; };
export function halos(list) {
  const g = new THREE.BufferGeometry(), c = new THREE.Color();
  g.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap(h => h.slice(0, 3)), 3)); g.setAttribute('size', new THREE.Float32BufferAttribute(list.map(h => h[3]), 1)); g.setAttribute('color', new THREE.Float32BufferAttribute(list.flatMap(h => c.set(h[4]).toArray()), 3));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { px: halos.px },
    vertexShader: 'attribute float size;attribute vec3 color;varying vec3 c;varying float f;uniform float px;void main(){c=color;vec4 v=modelViewMatrix*vec4(position,1.);f=1.-smoothstep(70.,190.,-v.z);gl_Position=projectionMatrix*v;gl_PointSize=min(size*px/-v.z,420.);}',
    fragmentShader: 'varying vec3 c;varying float f;void main(){float d=length(gl_PointCoord-.5)*2.;float a=pow(max(0.,1.-d),2.6)*.2;gl_FragColor=vec4(c*a*f,1.);\n#include <colorspace_fragment>\n}' });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 3; p.layers.enable(1); return p;
}
halos.px = { value: 700 };

// The street is a gentle curve. Everything is placed by (s along it, d across it); +d is the building side, −d is the water.
export class Path {
  constructor(A, k) { this.A = A; this.k = k; }
  x(s) { return this.A * Math.sin(s * this.k); }
  f(s) { const dx = this.A * this.k * Math.cos(s * this.k), l = Math.hypot(dx, 1); return [dx / l, -1 / l]; }
  pos(s, d = 0) { const [fx, fz] = this.f(s); return [this.x(s) - fz * d, -s + fx * d]; }
  locate(x, z) { let s = -z; for (let i = 0; i < 3; i++) { const [fx, fz] = this.f(s); s += (x - this.x(s)) * fx + (z + s) * fz; } const [fx, fz] = this.f(s); return [s, (x - this.x(s)) * -fz + (z + s) * fx]; }
  face(s, side) { const [fx, fz] = this.f(s); return Math.atan2(side * fz, side * -fx); } // rotation whose +z looks at the street
  heading(s) { const [fx, fz] = this.f(s); return Math.atan2(fx, fz); }
  put(b, s, d, fn, extra = 0) { const [x, z] = this.pos(s, d); b.at(x, 0, z, this.face(s, d >= 0 ? 1 : -1) + extra, fn); }
  along(b, s, d, y, fn) { const [x, z] = this.pos(s, d); b.at(x, y, z, this.heading(s), fn); } // +z runs down the street
  ribbon(b, s0, s1, d0, d1, y, h, c, step = 3, mat = 'smooth') {
    for (let s = s0; s < s1; s += step) { const e = Math.min(step, s1 - s), m = s + e / 2, [x, z] = this.pos(m, (d0 + d1) / 2), far = Math.max(...[d0, d1].map(d => { const [a, c] = this.pos(s, d), [p, q] = this.pos(s + e, d); return Math.hypot(p - a, q - c); })) /* the outside of a bend is longer than its middle */, wide = far > e * 1.3; b.at(x, wide && Math.round((s - s0) / step) % 2 ? .008 : 0, z, this.heading(m), () => b.box(0, y, 0, Math.abs(d1 - d0), h, Math.max(e * 1.09, far * 1.04), typeof c === 'function' ? c(s) : c, { flat: true, mat, uv: [(d0 + d1) / 2, m] })); }
  }
}

// The curve each street follows
export const STREET = { mumbai: new Path(15, 1 / 52), jersey: new Path(-13, 1 / 48), newyork: new Path(0, 1) };

export function sky(o) {
  const u = { top: { value: new THREE.Color(o.top) }, mid: { value: new THREE.Color(o.mid) }, low: { value: new THREE.Color(o.low) }, sun: { value: new THREE.Vector3(...o.sun).normalize() }, sunC: { value: new THREE.Color(o.sunC) }, stars: { value: o.stars }, disc: { value: o.disc }, glow: { value: o.glow }, uT: U.t, moon: { value: o.moon ? 1 : 0 } };
  const m = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: u,
    vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `varying vec3 d;uniform vec3 top,mid,low,sun,sunC;uniform float stars,disc,glow,moon,uT;
      float h(vec3 p){return fract(sin(dot(p,vec3(12.98,78.23,37.71)))*43758.5453);}
      float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(vec3(i,1.)),h(vec3(i+vec2(1,0),1.)),f.x),mix(h(vec3(i+vec2(0,1),1.)),h(vec3(i+vec2(1,1),1.)),f.x),f.y);}
      void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(low,mid,smoothstep(0.,.2,y));c=mix(c,top,smoothstep(.12,.62,y));
      float s=max(dot(v,sun),0.);c+=sunC*(pow(s,6.)*.28+pow(s,40.)*.35)*glow;
      vec2 cp=v.xz/(y+.12)*vec2(1.1,2.6)+uT*vec2(.006,.0025);float cl=n2(cp*1.1)*.46+n2(cp*2.5+4.)*.26+n2(cp*5.6)*.14+n2(cp*12.)*.08+n2(cp*26.)*.06;cl=smoothstep(.47,.8,cl)*smoothstep(.02,.16,y)*(1.-smoothstep(.45,.8,y));
      float cd=n2(cp*2.5+4.+sun.xz*.35);c=mix(c,mix(mid*.72+low*.12,sunC*1.15,clamp(.22+.6*pow(s,2.5)+(n2(cp*2.5+4.)-cd)*.9,0.,1.)),cl*(.72-.4*moon));
      vec3 sp=v*95.,g=floor(sp);float st=step(.9935,h(g))*smoothstep(.34,.05,length(fract(sp)-.5))*smoothstep(.08,.45,v.y)*stars;c+=st*(.35+h(g+3.))*(1.-cl);
      float e=smoothstep(cos(disc),cos(disc*.94),s);vec3 dc=sunC*mix(4.6,1.5,moon);if(moon>.5){vec3 r=normalize(cross(sun,vec3(0,1,0)));vec3 up=cross(r,sun);vec2 q=vec2(dot(v,r),dot(v,up))/disc;float k=length(q-vec2(.42,.12));dc*=.55+.45*smoothstep(.78,.86,k);dc-=.06*n2(q*5.);}
      c=mix(c,dc,e);gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` }));
  m.frustumCulled = false; m.renderOrder = 2; /* sky and sea come last, so only what is not covered gets painted */ m.layers.enable(1); m.u = u; return m;
}

// Water mirrors the sky, the skyline and the lights. Small things are left out of the mirror to keep it cheap.
// A mirror draws its surroundings a second time. It takes every other frame, and is smaller on a phone; ripples and wet asphalt hide both
export function thrifty(m) { const draw = m.onBeforeRender, t = m.getRenderTarget(); if (phone) t.setSize(Math.round(t.width * .7), Math.round(t.height * .7)); let k = 0; return (...a) => { if (k++ % 2 === 0) draw.apply(m, a); }; }
export function water(o) {
  const shader = { name: 'Water', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, t: { value: 0 }, a: { value: new THREE.Color(o.deep) }, b: { value: new THREE.Color(o.sky) }, sunC: { value: new THREE.Color(o.sunC) }, sun: { value: new THREE.Vector3(...o.sun).normalize() }, power: { value: o.power ?? 1 }, mir: { value: 0 }, wave: { value: o.wave ?? 1 } },
    vertexShader: 'uniform mat4 textureMatrix;varying vec4 vT;varying vec3 w;void main(){vT=textureMatrix*vec4(position,1.);vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `varying vec3 w;varying vec4 vT;uniform sampler2D tDiffuse;uniform float t,power,mir,wave;uniform vec3 a,b,sunC,sun,color;
      float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      vec3 n(vec2 p){vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.),d=30.*f*f*(f-1.)*(f-1.);float a=h(i),b=h(i+vec2(1,0)),c=h(i+vec2(0,1)),k=a-b-c+h(i+vec2(1,1));return vec3(a+(b-a)*u.x+(c-a)*u.y+k*u.x*u.y,d*vec2(b-a+k*u.y,c-a+k*u.x));} // height and slope at once
      // waves of five sizes. e: how much water one pixel covers. Ripples finer than that are left out, so distant water is calm to look at and cheap to draw
      vec3 H(vec2 p,float e){vec3 v=vec3(0.);float k=.5,fq=1.;mat2 J=mat2(1.);const mat2 M=mat2(1.712,1.284,-1.284,1.712);for(int i=0;i<5;i++){float q=e*fq,w=k/(1.+q*q*.6);if(q>5.){v.x+=k;break;}vec3 s=n(p+t*.35*float(i+1)*vec2(.6,-.4));v+=vec3(k*s.x,w*(s.yz*J));p=M*p;J=M*J;fq*=2.14;k*=.5;}return v;}
      void main(){vec3 v=w-cameraPosition;float dist=length(v);v/=dist;vec2 p=w.xz*.42;float fd=1./(1.+dist*.018);vec3 hh=H(p,.08+dist*.0016);float h0=hh.x;vec2 g=hh.yz;
      vec3 N=normalize(vec3(-g.x*.34*wave*(.25+fd),1.,-g.y*.34*wave*(.25+fd)));float fr=.03+.97*pow(1.-max(dot(-v,N),0.),4.);vec3 R=reflect(v,N);R.y=abs(R.y);
      vec3 ref=b*(.72+.5*R.y);if(mir>.5){vec2 u=vT.xy/vT.w+N.xz*vec2(.055,.13)*(.35+fd);vec3 m=texture2D(tDiffuse,clamp(u,.002,.998)).rgb;m+=texture2D(tDiffuse,clamp(u+vec2(0.,.012),.002,.998)).rgb+texture2D(tDiffuse,clamp(u-vec2(0.,.012),.002,.998)).rgb;ref=min(m/3.,vec3(6.));}
      vec3 c=mix(a*(.75+.5*h0),ref,clamp(fr*1.05,0.,.96));float s=max(dot(normalize(R*vec3(1.,.55,1.)),normalize(sun*vec3(1.,.55,1.))),0.);c+=sunC*(pow(s,220.)*3.2+pow(s,14.)*.12)*power;
      if(fd>.3){float foam=smoothstep(.66,.78,H(p*1.9+3.,.1).x)*fd*.10;c+=foam*b;}c=mix(c,b,smoothstep(90.,900.,dist)*.97);gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` };
  const m = new THREE.Reflector(new THREE.PlaneGeometry(o.size || 3000, o.size || 3000), { shader, textureWidth: 640, textureHeight: 384, clipBias: .002, multisample: 0 }); m.rotation.x = -Math.PI / 2; m.renderOrder = 1; m.u = m.material.uniforms; const rb = thrifty(m); m.mirror = on => { m.u.mir.value = on ? 1 : 0; m.onBeforeRender = on ? rb : () => {}; }; m.mirror(true); const cam = m.getReflectionCamera; m.getReflectionCamera = c => { const k = cam.call(m, c); k.layers.set(1); return k; }; return m;
}

// The side wall of a corner building: windows floor by floor where a plain party wall would show. s: where the wall is, face: ±1 along the street
export function flank(b, P, s, face, d0, depth, h, c, mat = 'punched', y0 = 4) { const q = Math.sign(d0); P.along(b, s, d0 + q * depth / 2, 0, () => { b.box(0, y0, face * .06, depth - .3, h - y0, .1, c, { mat, flat: true, seed: .55 + (Math.abs(s) * .137 % .4) }); b.box(0, y0 - .3, face * .1, depth, .28, .24, '#8f8478', { mat: 'stone', flat: true }); for (let k = 0; k < Math.floor(depth / 3); k++) b.win((k - (Math.floor(depth / 3) - 1) / 2) * 3, .7, face * .06, 2.1, 2.2, k % 3 === 1 ? '#000' : '#ffd29a', { ry: face > 0 ? 0 : Math.PI }); }); }
// ── shared street furniture ─────────────────────────────────
const TAU = Math.PI * 2;
// feather: fine compound leaves and a wide flat crown, as on a gulmohar or rain tree
export function tree(b, x, z, h, leaf, trunk = '#6b5648', r = Math.random, feather) {
  b.as('wood', () => { b.cyl(x, 0, z, h * .035, h * .5, trunk, { n: 8, rt: .75 }); for (let i = 0; i < 5; i++) { const a = i * 1.257 + r(), q = h * (.16 + r() * .1); b.bar([x, h * (.36 + r() * .1), z], [x + Math.cos(a) * q, h * (.6 + r() * .15), z + Math.sin(a) * q], h * .014, trunk); } });
  // the scan is green, so a leaf colour is given as what to multiply it by; leaves deep inside the crown get less light
  const cy = h * .74, hue = c => { const [R, G, B] = tint(c), k = R > G ? .85 : .4, f = .5 + r() * .35; return [R / .14, G / .2, B / .035].map(v => (1 - k + v * k) * f); }, N = 92, sp = feather ? .36 : .27;
  for (let i = 0; i < N; i++) { const a = r() * TAU, u = r() * 1.8 - .8, q = Math.sqrt(Math.max(0, 1 - u * u)), k = .42 + .58 * Math.sqrt(r()), n = [Math.cos(a) * q, u, Math.sin(a) * q], c = [x + n[0] * h * sp * k, cy + n[1] * h * (feather ? .13 : .2) * k, z + n[2] * h * sp * k], s = h * ((feather ? .12 : .085) + r() * .05), t = r() * TAU, U1 = [Math.cos(t) * s, (r() - .5) * s, Math.sin(t) * s], V1 = [-Math.sin(t) * s * (r() - .5) * 2, s, Math.cos(t) * s * (r() - .5) * 2], P = (i, j) => c.map((v, m) => v + U1[m] * i + V1[m] * j), dim = (.45 + .55 * k) * (.72 + .28 * u); b.leaf(feather ? 3 : 0, [[P(-1, -1), P(-1, 1)], [P(1, -1), P(1, 1)]], [n[0], n[1] + .45, n[2]], hue(leaf[i % leaf.length]).map(v => v * dim)); }
  b.solid(x, z, .4, .4, h * .5);
}
export function palm(b, x, z, h, r) {
  const lx = (r() - .5) * 1.4, lz = (r() - .5) * .8; let P = [x, 0, z]; b.as('wood', () => { for (let i = 1; i <= 9; i++) { const u = i / 9, N = [x + lx * u * u, h * u, z + lz * u * u]; b.bar(P, N, .17 - u * .06, i % 2 ? '#8a7462' : '#7a6656', { n: 9 }); b.cyl(N[0], N[1] - .05, N[2], .19 - u * .06, .07, '#5f4e42', { n: 9 }); P = N; } });
  for (let i = 0; i < 15; i++) { const a = i / 15 * TAU + r() * .4, l = 2.1 + r() * .7, up = .1 + r() * .75, w = .52, ca = Math.cos(a), sa = Math.sin(a), pts = [], ns = []; for (let k = 0; k <= 5; k++) { const q = k / 5, d = l * q * (1 - .12 * q * q), y = P[1] + up * l * q - (1.05 + (i % 3) * .28) * l * .55 * q * q, dr = .12 + .2 * q; pts.push([[P[0] + ca * d - sa * w, y - dr, P[2] + sa * d + ca * w], [P[0] + ca * d + sa * w, y - dr, P[2] + sa * d - ca * w]]); ns.push([ca * .3, 1, sa * .3]); } b.leaf(1, pts, ns, ['#d8e0b8', '#c0d0a0', '#e8dcae'][i % 3]); }
  for (let i = 0; i < 5; i++) b.ball(P[0] + Math.cos(i * 1.3) * .2, P[1] - .16, P[2] + Math.sin(i * 1.3) * .2, .13, '#9a8a4a', { n: 8, mat: 'smooth' }); b.solid(x, z, .4, .4, h);
}
export function windows(b, x0, y0, z, cols, rows, gx, gy, w, h, r, lit, dark, p = .5) { for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const x = x0 + (i - (cols - 1) / 2) * gx, on = r() < p; b.win(x, y0 + j * gy, z, w, h, on ? lit[Math.floor(r() * lit.length)] : '#000'); } }
// People are modelled and drawn by people.js. Here a city only says who stands where; clip names a movement.
export function person(b, x, z, ry, o, clip) { _v.set(x, 0, z).applyMatrix4(b.m); b.folk.push([_v.x, _v.y, _v.z, ry + Math.atan2(b.m.elements[8], b.m.elements[0]), o, clip || o.clip]); b.at(x, 0, z, 0, () => b.solid(0, 0, .5, .5, 1.75)); }
// someone sitting on an edge whose top is at height y
export function sitter(b, x, y, z, ry, o) { _v.set(x, y, z).applyMatrix4(b.m); b.folk.push([_v.x, _v.y, _v.z, ry + Math.atan2(b.m.elements[8], b.m.elements[0]), { ...o, sari: false, kurti: o.sari ? true : o.kurti }, 'sit']); }
// smooth normals across shallow edges, keep hard ones
export function soften(g, deg = 38) {
  const n = g.index ? g.toNonIndexed() : g; n.computeVertexNormals(); const P = n.attributes.position, N = n.attributes.normal, map = new Map(), lim = Math.cos(deg * Math.PI / 180), out = new Float32Array(N.count * 3); for (let i = 0; i < P.count; i++) { const k = [P.getX(i), P.getY(i), P.getZ(i)].map(v => Math.round(v * 500)).join(); (map.get(k) || map.set(k, []).get(k)).push(i); }
  for (const l of map.values()) for (const i of l) { let x = 0, y = 0, z = 0; const a = N.getX(i), b = N.getY(i), c = N.getZ(i); for (const j of l) { const d = N.getX(j), e = N.getY(j), f = N.getZ(j); if (a * d + b * e + c * f > lim) { x += d; y += e; z += f; } } const q = Math.hypot(x, y, z) || 1; out.set([x / q, y / q, z / q], i * 3); } // corners that ended up the same are stored once
  const seen = new Map(), p = [], q = [], I = []; for (let i = 0; i < P.count; i++) { const v = [P.getX(i), P.getY(i), P.getZ(i)], m = [out[i * 3], out[i * 3 + 1], out[i * 3 + 2]], key = v.map(x => Math.round(x * 2000)).join() + m.map(x => Math.round(x * 60)).join(); let j = seen.get(key); if (j === undefined) { seen.set(key, j = p.length / 3); p.push(...v); q.push(...m); } I.push(j); }
  const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); r.setAttribute('normal', new THREE.Float32BufferAttribute(q, 3)); r.setIndex(I); return r;
}
export function bench(b) { b.as('wood', () => { for (const z of [-.2, 0, .2]) b.box(0, .52, z, 2.1, .05, .16, '#8a6a4c'); for (const y of [.75, .95]) b.box(0, y, -.34, 2.1, .13, .04, '#8a6a4c', { rx: -.12 }); }); b.as('metal', () => { for (const x of [-.85, .85]) { b.box(x, .14, 0, .06, .4, .5, '#3a3a40'); b.bar([x, .5, -.3], [x, 1.12, -.38], .03, '#3a3a40'); } }); b.solid(0, 0, 2.1, .7, .57); }
export function crate(b, x, y, z, s, c, ry = 0) { b.at(x, y, z, ry, () => { b.box(0, 0, 0, s, s, s, c, { mat: 'wood' }); b.box(0, 0, 0, s * 1.03, s * .12, s * 1.03, '#6b4327'); b.box(0, s * .88, 0, s * 1.03, s * .12, s * 1.03, '#6b4327'); b.solid(0, 0, s, s, s); }); }
export function screen(w, h, draw, fps = 12) { // an animated display
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; let last = -1;
  tex.tick = t => { if (t - last < 1 / fps) return; last = t; draw(g, w, h, t); tex.needsUpdate = true; }; tex.tick(0); return tex;
}

export const tickNear = (ticks, t, cat) => { for (const k of ticks) if (k.at.distanceToSquared(cat.group.position) < 1600) k.tick(t); };
