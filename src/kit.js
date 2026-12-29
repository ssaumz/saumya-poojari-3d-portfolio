// World-building kit: everything static is merged into a few meshes, so a whole street costs a handful of draw calls.
import * as THREE from './three.js';
import { LAYER, surface, windowMat, leafMat, sway, U } from './materials.js';

export const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

const cache = {}, unit = (k, f) => cache[k] || (cache[k] = f());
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
// i holds the triangles in three groups by the size of the shape they belong to: large, small, tiny
const bag = () => ({ p: new List(), n: new List(), c: new List(), u: new List(), mt: new List(), t: new List(), i: [0, 1, 2].map(() => new List(Uint32Array)) });
const SMALL = .95, TINY = .32; // metres
// Small shapes are only drawn up close, where they are more than a few pixels tall: how far away their tile may be, for small and tiny
export const phone = typeof matchMedia !== 'undefined' && matchMedia('(pointer:coarse)').matches;
export const REACH = phone ? [0, 85, 40] : [0, 170, 80];
// Once the graphics card has the numbers, the copy in memory is let go
export const drop = function () { this.array = null; };
const attr = (l, k) => new THREE.BufferAttribute(l.done(), k).onUpload(drop);

// One lettering style for each city, used by its signs, screens and headings: hand-painted railway boards for Mumbai, clean geometric
// capitals for New Jersey, a high-contrast magazine face for New York. '$' stands for the size.
export const FACE = { mumbai: '400 $px "Yatra One", "Mukta", sans-serif', jersey: '600 $px "Jost", "Mukta", sans-serif', newyork: '400 $px "Abril Fatface", "Mukta", serif' };
export class Builder {
  // map: the light version of a city for the view from above. Everything too small to see from there is left out
  constructor({ face = FACE.jersey, map = false, off = false } = {}) { this.face = face; this.map = map; this.off = off; this.L = { matte: bag(), glow: bag(), pool: bag(), win: bag(), leaf: bag() }; this.m = new THREE.Matrix4(); this.stack = []; this.signs = []; this.posters = []; this.colliders = []; this.canopies = []; this.halos = []; this.folk = []; this.kind = 'matte'; this.mat = 'plaster'; }
  as(mat, fn) { const m = this.mat; this.mat = mat; fn(); this.mat = m; return this; }
  at(x, y, z, ry, fn) { this.stack.push(this.m.clone()); this.m.multiply(_ry.makeRotationY(ry || 0).setPosition(x, y, z)); fn(); this.m = this.stack.pop(); return this; }
  geo(g, x, y, z, sx, sy, sz, color, o = {}) {
    if (this.off) return this; const kind = o.kind || this.kind, matte = kind === 'matte'; g.boundingBox || g.computeBoundingBox(); const B = g.boundingBox, W = (B.max.x - B.min.x) * Math.abs(sx), H = (B.max.y - B.min.y) * Math.abs(sy), D = (B.max.z - B.min.z) * Math.abs(sz), long = Math.max(W, H, D), size = Math.min(long, 6 * (W + H + D - long - Math.min(W, H, D))); if (this.map && size < (matte ? 1.6 : 1)) return this; // a long thin thing, like a wire, counts as small
    const L = this.L[kind], P = g.attributes.position.array, N = g.attributes.normal.array, I = g.index?.array, base = L.p.n / 3, len = P.length, count = len / 3;
    _l.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), _s.set(sx, sy, sz)); _nl.getNormalMatrix(_l); _m.multiplyMatrices(this.m, _l); _n.getNormalMatrix(_m);
    const M = _m.elements, Q = _n.elements, l = _l.elements, q = _nl.elements, C = tint(color), T = o.top && tint(o.top), name = o.mat || (color === '#e8ecff' ? 'snow' : this.mat), layer = LAYER[name] + (LAYER[name] > 19 ? (o.seed ?? _rs()) * .97 : 0), ou = o.uv ? o.uv[0] : 0, ov = o.uv ? o.uv[1] : 0, even = !matte || o.flat;
    const p = L.p.room(len), n = L.n.room(len), c = L.c.room(len), u = matte && L.u.room(count * 2), mt = matte && L.mt.room(count); let w = L.p.n, uw = L.u.n;
    for (let i = 0; i < len; i += 3, w += 3) {
      const a = P[i], b = P[i + 1], d = P[i + 2], e = N[i], f = N[i + 1], h = N[i + 2], t = clamp(b + .5, 0, 1), k = even ? 1 : .84 + .16 * t;
      p[w] = M[0] * a + M[4] * b + M[8] * d + M[12]; p[w + 1] = M[1] * a + M[5] * b + M[9] * d + M[13]; p[w + 2] = M[2] * a + M[6] * b + M[10] * d + M[14];
      const nx = Q[0] * e + Q[3] * f + Q[6] * h, ny = Q[1] * e + Q[4] * f + Q[7] * h, nz = Q[2] * e + Q[5] * f + Q[8] * h, r = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1); n[w] = nx * r; n[w + 1] = ny * r; n[w + 2] = nz * r;
      if (T) { c[w] = (C[0] + (T[0] - C[0]) * t) * k; c[w + 1] = (C[1] + (T[1] - C[1]) * t) * k; c[w + 2] = (C[2] + (T[2] - C[2]) * t) * k; } else { c[w] = C[0] * k; c[w + 1] = C[1] * k; c[w + 2] = C[2] * k; }
      if (matte) { // the texture is laid on from the side the shape faces
        const ax = Math.abs(q[0] * e + q[3] * f + q[6] * h), ay = Math.abs(q[1] * e + q[4] * f + q[7] * h), az = Math.abs(q[2] * e + q[5] * f + q[8] * h), up = ay > ax && ay > az, X = !up && ax > az ? l[2] * a + l[6] * b + l[10] * d + l[14] : l[0] * a + l[4] * b + l[8] * d + l[12];
        u[uw++] = X + ou; u[uw++] = (up ? l[2] * a + l[6] * b + l[10] * d + l[14] : l[1] * a + l[5] * b + l[9] * d + l[13]) + ov; }
    }
    if (matte) { mt.fill(layer, L.mt.n, L.mt.n + count); L.mt.n += count; L.u.n = uw; } L.p.n = L.n.n = L.c.n = w;
    const G = L.i[!matte || size >= SMALL ? 0 : size < TINY ? 2 : 1], k = I ? I.length : count, J = G.room(k); let j = G.n; if (I) for (let i = 0; i < k; i++) J[j++] = base + I[i]; else for (let i = 0; i < k; i++) J[j++] = base + i; G.n = j; return this;
  }
  // a pane of glass with a room behind it
  win(x, y, z, w, h, color, o = {}) {
    if (this.off) return this;
    const L = this.L.win, base = L.p.n / 3, ry = o.ry || 0, cx = Math.cos(ry), sx = Math.sin(ry), sd = o.seed ?? _rs(), C = tint(color), k = Math.max(...C) < .16 ? 0 : o.lit ?? 1;
    _n.getNormalMatrix(this.m); const n = _v.set(sx, 0, cx).applyMatrix3(_n).normalize().toArray(), t = _v.set(cx, 0, -sx).applyMatrix3(_n).normalize().toArray();
    for (const [a, b] of [[-.5, 0], [.5, 0], [.5, 1], [-.5, 1]]) { _v.set(x + a * w * cx, y + b * h, z - a * w * sx).applyMatrix4(this.m); L.p.push(_v.x, _v.y, _v.z); L.n.push(...n); L.t.push(...t); L.u.push(a + .5, b, w, h); L.c.push(C[0] * k, C[1] * k, C[2] * k, sd); }
    L.i[0].push(base, base + 1, base + 2, base, base + 2, base + 3); return this;
  }
  // foliage card. cell: 0 broadleaf, 1 palm, 2 snowy pine. pts: strip of [left, right] pairs
  leaf(cell, pts, n, color) {
    const L = this.L.leaf, base = L.p.n / 3, C = tint(color); _n.getNormalMatrix(this.m); pts.forEach(([a, b], i) => { const u = (cell + .015 + .97 * i / (pts.length - 1)) / 3; for (const [q, v] of [[a, 0.01], [b, .99]]) { _v.set(...q).applyMatrix4(this.m); L.p.push(_v.x, _v.y, _v.z); const nn = Array.isArray(n[0]) ? n[i] : n; _v.set(...nn).applyMatrix3(_n).normalize(); L.n.push(_v.x, _v.y, _v.z); L.u.push(u, v); L.c.push(...C); } if (i) L.i[0].push(base + i * 2 - 2, base + i * 2 - 1, base + i * 2, base + i * 2 - 1, base + i * 2 + 1, base + i * 2); }); return this;
  }
  // y is always the underside, so things stack naturally
  box(x, y, z, w, h, d, c, o) { if (o?.rx && w > 1 && d > .9 && y > 1.7 && (o.mat || this.mat) === 'cloth') this.canopy(x, y, z, w, d, Math.abs(Math.sin(o.rx)) * d / 2); return this.geo(unit('box', () => new THREE.BoxGeometry(1, 1, 1)), x, y + h / 2, z, w, h, d, c, o); }
  cyl(x, y, z, r, h, c, o = {}) { const n = this.map ? Math.min(o.n || 14, 7) : o.n || 14, t = o.rt ?? 1; return this.geo(unit('c' + n + '_' + t, () => new THREE.CylinderGeometry(t, 1, 1, n)), x, y + h / 2, z, r, h, o.rz2 || r, c, o); }
  ball(x, y, z, r, c, o = {}) { const n = this.map ? 9 : o.n || 14; return this.geo(unit('s' + n, () => new THREE.SphereGeometry(1, n, Math.ceil(n * .7))), x, y, z, r * (o.sx || 1), r * (o.sy || 1), r * (o.sz || 1), c, o); }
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
    const k = Math.min(110, 1024 / w); _m.compose(_p.set(x, y + h / 2, z), _q.setFromEuler(_e.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), _s.set(w, h, 1)).premultiply(this.m);
    this.signs.push({ lines: Array.isArray(text) ? text : [text], o, W: Math.round(w * k), H: Math.round(h * k), at: [[-.5, .5], [.5, .5], [-.5, -.5], [.5, -.5]].map(([a, b]) => _v.set(a, b, 0).applyMatrix4(_m).toArray()) }); return this;
  }
  poster(tex, x, y, z, w, h, o = {}) { // a picture or an animated screen
    if (this.map) return null; const m = new THREE.Mesh(unit('pane', () => new THREE.PlaneGeometry(1, 1)), new THREE.MeshBasicMaterial({ map: tex, transparent: !!o.clear, color: new THREE.Color().setScalar((o.lit ?? .85) * (o.neon ? 2.2 : 1)), side: o.double ? THREE.DoubleSide : THREE.FrontSide }));
    _m.compose(_p.set(x, y + h / 2, z), _q.setFromEuler(_e.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), _s.set(w, h, 1)).premultiply(this.m); m.applyMatrix4(_m); this.posters.push(m); tex.at = m.position; return m;
  }
  build(o = {}) {
    const g = new THREE.Group();
    for (const k in this.L) {
      const L = this.L[k], matte = k === 'matte'; if (!L.p.n) continue; const b = new THREE.BufferGeometry(); let m; b.setAttribute('position', attr(L.p, 3)); b.setAttribute('normal', attr(L.n, 3));
      if (matte) { b.setAttribute('color', attr(L.c, 3)); b.setAttribute('auv', attr(L.u, 2)); b.setAttribute('mat', attr(L.mt, 1)); m = surface(); }
      else if (k === 'win') { b.setAttribute('wuv', attr(L.u, 4)); b.setAttribute('wtan', attr(L.t, 3)); b.setAttribute('wcol', attr(L.c, 4)); m = windowMat(); }
      else if (k === 'leaf') { b.setAttribute('color', attr(L.c, 3)); b.setAttribute('uv', attr(L.u, 2)); m = leafMat(); }
      else { b.setAttribute('color', attr(L.c, 3)); m = k === 'glow' ? new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, color: new THREE.Color().setScalar(o.glow ?? 1.7) }) : new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, polygonOffset: true, polygonOffsetFactor: -2, color: new THREE.Color().setScalar(.42) }); }
      if (matte) for (const q of [2, 1]) if (o.whole || L.i[q].n < 900) { const to = L.i[q - 1], n = L.i[q].n; to.room(n).set(L.i[q].a.subarray(0, n), to.n); to.n += n; L.i[q].n = 0; } // too little to be worth its own draw
      const P = L.p.a; L.i.forEach((I, level) => { if (I.n) for (const q of tiles(b, I.a.subarray(0, I.n), P, I.n > (level ? 30000 : 90000), this.map ? 2 : 1)) {
        const mesh = new THREE.Mesh(q, m); if (matte || k === 'leaf') { mesh.castShadow = o.cast !== false && level < (phone ? 1 : 2); mesh.receiveShadow = true; } if (k === 'leaf' && mesh.castShadow) mesh.customDepthMaterial = leafDepth(); if (k === 'pool') mesh.renderOrder = 2; if ((matte && !level) || k === 'glow') mesh.layers.enable(1); if (k === 'win') mesh.layers.enable(2); if (level) mesh.userData.reach = REACH[level]; g.add(mesh); if (!level) g[k] = mesh; } }); this.L[k] = null;
    }
    if (this.signs.length) lettering(this.signs, this.face, g); for (const s of this.posters) { s.layers.enable(2); g.add(s); }
    if (this.halos.length) g.add(halos(this.halos));
    return g;
  }
}

// Vehicles of one kind share their shape. how: the options of the city being built
export function fleet(fn, how) { const made = how.fleet ||= new Map(), g = made.get(fn); if (g) return g.clone(); const b = new Builder(how); fn(b); const n = b.build(); made.set(fn, n); return n; }

// Paints signs side by side onto sheets of 2048 pixels, tallest first
const SHEET = 2048, GAP = 6;
function lettering(signs, face, group) {
  const list = [...signs].sort((a, b) => b.H - a.H), pages = []; let x = 0, y = 0, row = 0, page = null;
  for (const s of list) { if (x + s.W + GAP * 2 > SHEET) { x = 0; y += row; row = 0; } if (!page || y + s.H + GAP * 2 > SHEET) { pages.push(page = []); x = y = row = 0; } s.x = x + GAP; s.y = y + GAP; x += s.W + GAP * 2; row = Math.max(row, s.H + GAP * 2); page.push(s); }
  for (const page of pages) {
    const c = document.createElement('canvas'), H = page === pages.at(-1) ? Math.min(SHEET, 2 ** Math.ceil(Math.log2(Math.max(...page.map(s => s.y + s.H + GAP))))) : SHEET; c.width = SHEET; c.height = H; const g = c.getContext('2d'); for (const s of page) { g.save(); g.translate(s.x, s.y); letter(g, s, face); g.restore(); }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.onUpdate = () => { c.width = c.height = 1; tex.onUpdate = null; };
    for (const clear of [false, true]) { const L = page.filter(s => (s.o.bg === null) === clear); if (!L.length) continue; const p = [], u = [], q = [], I = []; for (const s of L) { const a = p.length / 3, k = (s.o.lit ?? .85) * (s.o.neon ? 2.2 : 1), l = s.x / SHEET, r = (s.x + s.W) / SHEET, t = 1 - s.y / H, d = 1 - (s.y + s.H) / H; for (const v of s.at) { p.push(...v); q.push(k, k, k); } u.push(l, t, r, t, l, d, r, d); I.push(a, a + 2, a + 1, a + 2, a + 3, a + 1); if (s.o.double) I.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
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
function tiles(b, I, P, split, k) {
  const make = (index, x) => { const g = new THREE.BufferGeometry(); for (const n in b.attributes) g.setAttribute(n, b.attributes[n]); g.setIndex(new THREE.BufferAttribute(index, 1).onUpload(drop)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3((x[0] + x[3]) / 2, (x[1] + x[4]) / 2, (x[2] + x[5]) / 2), Math.hypot(x[3] - x[0], x[4] - x[1], x[5] - x[2]) / 2); return g; };
  const box = () => [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], grow = (x, i) => { i *= 3; for (let j = 0; j < 3; j++) { const v = P[i + j]; if (v < x[j]) x[j] = v; if (v > x[j + 3]) x[j + 3] = v; } };
  if (!split) { const x = box(); for (let i = 0; i < I.length; i++) grow(x, I[i]); return [make(I.slice(), x)]; }
  const ids = new Map(), n = [], tri = new Uint16Array(I.length / 3); for (let i = 0, t = 0; i < I.length; i += 3, t++) { const a = I[i] * 3, key = Math.floor(P[a + 2] / (34 * k)) * 4096 + Math.floor((P[a] + 1000) / (60 * k)); let q = ids.get(key); if (q === undefined) { ids.set(key, q = n.length); n.push(0); } tri[t] = q; n[q] += 3; }
  const out = n.map(c => [new Uint32Array(c), box(), 0]); for (let t = 0; t < tri.length; t++) { const o = out[tri[t]]; for (let j = 0; j < 3; j++) { const v = I[t * 3 + j]; o[0][o[2]++] = v; grow(o[1], v); } } return out.map(o => make(o[0], o[1]));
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
    for (let s = s0; s < s1; s += step) { const e = Math.min(step, s1 - s), m = s + e / 2, [x, z] = this.pos(m, (d0 + d1) / 2); b.at(x, 0, z, this.heading(m), () => b.box(0, y, 0, Math.abs(d1 - d0), h, e * 1.09, typeof c === 'function' ? c(s) : c, { flat: true, mat, uv: [(d0 + d1) / 2, m] })); }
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
// A mirror draws its surroundings a second time. On a phone it is smaller and takes every other frame; ripples and wet asphalt hide both
export function thrifty(m) { const draw = m.onBeforeRender; if (!phone) return draw; const t = m.getRenderTarget(); t.setSize(Math.round(t.width * .7), Math.round(t.height * .7)); let k = 0; return (...a) => { if (k++ % 2 === 0) draw.apply(m, a); }; }
export function water(o) {
  const shader = { name: 'Water', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, t: { value: 0 }, a: { value: new THREE.Color(o.deep) }, b: { value: new THREE.Color(o.sky) }, sunC: { value: new THREE.Color(o.sunC) }, sun: { value: new THREE.Vector3(...o.sun).normalize() }, power: { value: o.power ?? 1 }, mir: { value: 0 }, wave: { value: o.wave ?? 1 } },
    vertexShader: 'uniform mat4 textureMatrix;varying vec4 vT;varying vec3 w;void main(){vT=textureMatrix*vec4(position,1.);vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `varying vec3 w;varying vec4 vT;uniform sampler2D tDiffuse;uniform float t,power,mir,wave;uniform vec3 a,b,sunC,sun,color;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      float H(vec2 p){float v=0.,k=.5;for(int i=0;i<5;i++){v+=k*n(p+t*.35*float(i+1)*vec2(.6,-.4));p=mat2(1.6,1.2,-1.2,1.6)*p*1.07;k*=.5;}return v;}
      void main(){vec3 v=w-cameraPosition;float dist=length(v);v/=dist;vec2 p=w.xz*.42;float fd=1./(1.+dist*.018);float e=.08+dist*.0016;float h0=H(p);vec2 g=vec2(H(p+vec2(e,0.))-h0,H(p+vec2(0.,e))-h0)/e;
      vec3 N=normalize(vec3(-g.x*.34*wave*(.25+fd),1.,-g.y*.34*wave*(.25+fd)));float fr=.03+.97*pow(1.-max(dot(-v,N),0.),4.);vec3 R=reflect(v,N);R.y=abs(R.y);
      vec3 ref=b*(.72+.5*R.y);if(mir>.5){vec2 u=vT.xy/vT.w+N.xz*vec2(.055,.13)*(.35+fd);vec3 m=texture2D(tDiffuse,clamp(u,.002,.998)).rgb;m+=texture2D(tDiffuse,clamp(u+vec2(0.,.012),.002,.998)).rgb+texture2D(tDiffuse,clamp(u-vec2(0.,.012),.002,.998)).rgb;ref=min(m/3.,vec3(6.));}
      vec3 c=mix(a*(.75+.5*h0),ref,clamp(fr*1.05,0.,.96));float s=max(dot(normalize(R*vec3(1.,.55,1.)),normalize(sun*vec3(1.,.55,1.))),0.);c+=sunC*(pow(s,220.)*3.2+pow(s,14.)*.12)*power;
      float foam=smoothstep(.66,.78,H(p*1.9+3.))*fd*.10;c+=foam*b;c=mix(c,b,smoothstep(90.,900.,dist)*.97);gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` };
  const m = new THREE.Reflector(new THREE.PlaneGeometry(o.size || 3000, o.size || 3000), { shader, textureWidth: 640, textureHeight: 384, clipBias: .002, multisample: 0 }); m.rotation.x = -Math.PI / 2; m.renderOrder = 1; m.u = m.material.uniforms; const rb = thrifty(m); m.mirror = on => { m.u.mir.value = on ? 1 : 0; m.onBeforeRender = on ? rb : () => {}; }; m.mirror(true); const cam = m.getReflectionCamera; m.getReflectionCamera = c => { const k = cam.call(m, c); k.layers.set(1); return k; }; return m;
}

// The side wall of a corner building: windows floor by floor where a plain party wall would show. s: where the wall is, face: ±1 along the street
export function flank(b, P, s, face, d0, depth, h, c, mat = 'punched', y0 = 4) { const q = Math.sign(d0); P.along(b, s, d0 + q * depth / 2, 0, () => { b.box(0, y0, face * .06, depth - .3, h - y0, .1, c, { mat, flat: true, seed: .55 + (Math.abs(s) * .137 % .4) }); b.box(0, y0 - .3, face * .1, depth, .28, .24, '#8f8478', { mat: 'stone', flat: true }); for (let k = 0; k < Math.floor(depth / 3); k++) b.win((k - (Math.floor(depth / 3) - 1) / 2) * 3, .7, face * .06, 2.1, 2.2, k % 3 === 1 ? '#000' : '#ffd29a', { ry: face > 0 ? 0 : Math.PI }); }); }
// ── shared street furniture ─────────────────────────────────
const TAU = Math.PI * 2;
export function tree(b, x, z, h, leaf, trunk = '#6b5648', r = Math.random) {
  b.as('wood', () => { b.cyl(x, 0, z, h * .035, h * .5, trunk, { n: 8, rt: .75 }); for (let i = 0; i < 5; i++) { const a = i * 1.257 + r(), q = h * (.16 + r() * .1); b.bar([x, h * (.36 + r() * .1), z], [x + Math.cos(a) * q, h * (.6 + r() * .15), z + Math.sin(a) * q], h * .014, trunk); } });
  const cy = h * .74, tint = c => (c === '#e0578a' ? '#ff7ab0' : ['#dfe8c8', '#c8dcb0', '#f0f0cc'][Math.floor(r() * 3)]);
  for (let i = 0; i < 46; i++) { const a = r() * TAU, u = r() * 1.8 - .8, q = Math.sqrt(Math.max(0, 1 - u * u)), k = .55 + .45 * Math.sqrt(r()), n = [Math.cos(a) * q, u, Math.sin(a) * q], c = [x + n[0] * h * .27 * k, cy + n[1] * h * .2 * k, z + n[2] * h * .27 * k], s = h * (.13 + r() * .06), t = r() * TAU, U1 = [Math.cos(t) * s, (r() - .5) * s, Math.sin(t) * s], V1 = [-Math.sin(t) * s * (r() - .5) * 2, s, Math.cos(t) * s * (r() - .5) * 2], P = (i, j) => c.map((v, m) => v + U1[m] * i + V1[m] * j); b.leaf(0, [[P(-1, -1), P(-1, 1)], [P(1, -1), P(1, 1)]], [n[0], n[1] + .45, n[2]], tint(leaf[i % leaf.length])); }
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

// ── vehicles, built from side profiles like the real thing ──
let _wg, _tyre, _rim; const wg = () => _wg || (_wg = new THREE.CylinderGeometry(1, 1, 1, 22)), lathe = (p, n) => new THREE.LatheGeometry(p.map(v => new THREE.Vector2(...v)), n).rotateZ(Math.PI / 2);
const tyre = () => _tyre || (_tyre = lathe([[.62, -.5], [.9, -.5], [.975, -.4], [1, -.22], [1, .22], [.975, .4], [.9, .5], [.62, .5]], 26)), rim = () => _rim || (_rim = lathe([[.64, -.44], [.6, -.4], [.56, -.2], [.18, -.12], [.16, -.2], [0, -.21]], 26));
export function wheel(b, x, y, z, r, w = .22, spokes = 5) {
  const s = Math.sign(x) || 1; b.geo(tyre(), x, y, z, w, r, r, '#17171a', { flat: true, mat: 'dark' }); b.geo(rim(), x, y, z, -s * w, r, r, '#777a80', { flat: true, mat: 'chrome' }); b.geo(wg(), x + s * w * .04, y, z, r * .6, w * .5, r * .6, '#141416', { rz: Math.PI / 2, flat: true, mat: 'dark' });
  if (spokes) for (let k = 0; k < spokes; k++) { const a = k / spokes * Math.PI * 2 + z; b.box(x + s * w * .38, y + Math.cos(a) * r * .36 - r * .06, z + Math.sin(a) * r * .36, w * .16, r * .12, r * .56, '#b4b7bd', { rx: a + Math.PI / 2, flat: true, mat: 'chrome' }); }
}
const prof = {}; function profile(key, pts, width, taper = 0, y0 = 0, bev = .05) { return prof[key] || (prof[key] = (() => { const s = new THREE.Shape(); pts(s); const g = new THREE.ExtrudeGeometry(s, { depth: width - bev * 2, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 3, curveSegments: 12 }); g.translate(0, 0, -(width - bev * 2) / 2); g.rotateY(-Math.PI / 2); const P = g.attributes.position; if (taper) for (let i = 0; i < P.count; i++) { const k = 1 - Math.max(0, P.getY(i) - y0) * taper; P.setX(i, P.getX(i) * k); } return soften(g); })()); }
// A car body as a lofted skin: cross-sections along the length, each following the shoulder, the tumblehome of the glass
// and the wheel arches. Paint, glass and trim are one surface split by where a point falls, so nothing floats or gaps.
const MODELS = {
  // half length, width, wheel positions and radius, then side lines as [z, y]: top of the body (belt), roofline
  sedan: { L: 2.36, W: 1.84, f: 1.42, r: -1.42, R: .335, belt: [[-2.36, .86], [-2.1, .99], [-1.3, 1.0], [.9, .93], [1.1, .92], [2.0, .8], [2.28, .68], [2.36, .6]], roof: [[-1.72, 1.0], [-1.05, 1.33], [-.35, 1.455], [.25, 1.44], [.65, 1.3], [1.28, .92]] },
  suv: { L: 2.38, W: 1.92, f: 1.44, r: -1.42, R: .38, belt: [[-2.38, .98], [-2.2, 1.1], [-1.3, 1.1], [1.0, 1.05], [1.95, .98], [2.26, .84], [2.38, .66]], roof: [[-2.24, 1.12], [-1.95, 1.58], [-1.2, 1.72], [.1, 1.71], [.6, 1.6], [1.2, 1.05]] },
  old: { L: 2.02, W: 1.6, f: 1.24, r: -1.16, R: .31, belt: [[-2.02, .8], [-1.92, .92], [-1.2, .93], [.75, .92], [1.86, .88], [2.0, .8], [2.02, .7]], roof: [[-1.2, .93], [-.94, 1.38], [-.5, 1.47], [.1, 1.46], [.36, 1.4], [.78, .92]], boxy: 1 },
};
const line = (A, z) => { if (z <= A[0][0]) return A[0][1]; for (let i = 1; i < A.length; i++) if (z <= A[i][0]) { const [a, p] = A[i - 1], [c, q] = A[i], t = (z - a) / (c - a), m0 = i > 1 ? (q - A[i - 2][1]) / (c - A[i - 2][0]) : (q - p) / (c - a), m1 = i < A.length - 1 ? (A[i + 1][1] - p) / (A[i + 1][0] - a) : (q - p) / (c - a), h = c - a, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * p + (t3 - 2 * t2 + t) * h * m0 + (3 * t2 - 2 * t3) * q + (t3 - t2) * h * m1; } return A[A.length - 1][1]; };
const shells = {}; function shell(kind) {
  if (shells[kind]) return shells[kind]; const m = MODELS[kind], { L, W } = m, zs = new Set(), r0 = m.roof[0][0], r1 = m.roof[m.roof.length - 1][0]; for (let i = 0; i <= 44; i++) { const u = i / 44 * 2 - 1; zs.add(+(L * Math.sign(u) * (1 - (1 - Math.abs(u)) ** 1.25)).toFixed(3)); } for (const c of [m.f, m.r]) for (let i = 0; i <= 12; i++) zs.add(+(c - Math.cos(i / 12 * Math.PI) * (m.R + .06)).toFixed(3)); for (const v of [r0, r1]) zs.add(v);
  const Z = [...zs].sort((a, c) => a - c), N = 23, P = [], part = [], idx = { body: [], glass: [] };
  for (const z of Z) {
    const e = Math.abs(z) / L, pl = z > 0 ? 1 - .2 * smooth(.62, 1, e) ** 1.4 * (m.boxy ? .35 : 1) - .1 * smooth(.93, 1, e) : 1 - .13 * smooth(.66, 1, e) * (m.boxy ? .4 : 1) - .08 * smooth(.95, 1, e), hw = W / 2 * pl, belt = line(m.belt, z), cab = z > r0 && z < r1, roof = cab ? Math.max(belt, line(m.roof, z)) : belt; let sill = .2 + .12 * smooth(.8, 1, e) * (z > 0 ? 1 : 1.3), arch = 0; for (const c of [m.f, m.r]) { const q = m.R + .055, k = Math.abs(z - c); if (k < q) { arch = Math.sqrt(q * q - k * k) + m.R; } } const lo = Math.max(sill, arch);
    for (let j = 0; j < N; j++) { // from the sill up over the shoulder to the middle of the roof
      let x, y; if (j <= 9) { const t = j / 9; y = lerp(lo, belt - .02, t); const v = (y - .2) / (belt - .2); x = hw * (.955 + .045 * Math.sin(Math.min(1, v * 1.25) * Math.PI * .62) - .05 * smooth(.8, 1, v)) + (arch && t < .25 ? .012 : 0) - (Math.abs(v - .62) < .06 && !m.boxy ? .006 : 0); }
      else if (j <= 17) { const t = (j - 9) / 8, h = roof - belt; y = belt - .02 + (h + .0) * t * .97 + .02 * t; x = hw * (.95 - .035 * Math.min(1, t * 4) * (cab ? 1 : .5)) - (cab ? h * .42 * t ** 1.15 : t * .16 * hw); if (!cab) y = belt - .02 + .03 * t; }
      else { const t = (j - 17) / 5, top = roof + (cab ? .035 * Math.min(1, (roof - belt) * 4) : .02); const x0 = cab ? hw * .915 - (roof - belt) * .42 : hw * .8; x = x0 * (1 - t); y = lerp(cab ? belt - .02 + (roof - belt) * .97 + .02 : belt + .01, top, 1 - (1 - t) ** 2.4); }
      P.push([x, y, z]); part.push(cab && roof - belt > .05);
    }
  }
  const M2 = Z.length; const mk = side => { for (let i = 0; i < M2 - 1; i++) for (let j = 0; j < N - 1; j++) { const a = i * N + j, c = a + 1, d = a + N, e = d + 1, zc = (Z[i] + Z[i + 1]) / 2, inCab = part[a] || part[d], yb = line(m.belt, zc), rf = line(m.roof, zc), pillar = m.boxy ? .05 : .06, B = zc > r0 && zc < r1; let g = false; if (inCab && B) { const slope = Math.abs((line(m.roof, zc + .05) - line(m.roof, zc - .05)) / .1); if (j >= 10 && j < 17) g = rf - yb > .16 && Math.abs(zc - (kind === 'suv' ? -.35 : -.28)) > pillar && !(kind === 'suv' && Math.abs(zc + 1.42) < .08) && slope < 1.6; if (j >= 18 && slope > .3 && (zc > .3 || zc < -.7) && rf - yb > .03) g = true; if (j >= 10 && j < 17 && slope > .55 && rf - yb < .3) g = false; }
    const I = idx[g ? 'glass' : 'body']; side > 0 ? I.push(a, d, c, c, d, e) : I.push(a + M2 * N, c + M2 * N, d + M2 * N, c + M2 * N, e + M2 * N, d + M2 * N); } }; mk(1); mk(-1);
  const all = [...P, ...P.map(([x, y, z]) => [-x, y, z])]; for (const [row, s] of [[0, -1], [M2 - 1, 1]]) for (let j = 0; j < N - 1; j++) { const a = row * N + j, c = a + 1, d = a + M2 * N, e = c + M2 * N; s > 0 ? idx.body.push(a, d, c, c, d, e) : idx.body.push(a, c, d, c, e, d); }
  const geo = I => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(all.flat(), 3)); g.setIndex(I); return soften(g, 42); }; return (shells[kind] = { m, body: geo(idx.body), glass: geo(idx.glass) });
}

export function car(b, kind) {
  const S = kind === 'taxi' ? 'old' : kind === 'suv' || kind === 'cab' || /^#(17|2c3|e2e|c9c)/.test(kind) ? 'suv' : 'sedan', { m, body, glass } = shell(S), { L, W, R } = m, c = kind === 'taxi' ? '#141416' : kind === 'cab' ? '#eeb01e' : kind === 'suv' ? '#5a6068' : kind, X = W / 2, old = S === 'old', belt = z => line(m.belt, z);
  if (b.map) { b.box(0, .3, 0, W, .55, L * 2, c, { flat: true, mat: 'paint' }); b.box(0, .85, -.25, W * .84, .5, L, kind === 'taxi' ? '#eab022' : '#0c1016', { flat: true, mat: 'glass' }); return; }
  b.geo(body, 0, 0, 0, 1, 1, 1, c, { flat: true, mat: 'paint' }); b.geo(glass, 0, 0, 0, 1, 1, 1, '#0c1016', { flat: true, mat: 'glass' });
  b.box(0, .16, 0, W * .84, .3, L * 1.86, '#0b0b0d', { mat: 'dark' }); for (const x of [1, -1]) for (const z of [m.f, m.r]) { b.geo(wg(), x * (X - .2), R + .01, z, R + .05, .3, R + .05, '#070708', { rz: Math.PI / 2, flat: true, mat: 'dark' }); wheel(b, x * (X - .115), R, z, R, .2, old ? 0 : 5); if (old) b.geo(wg(), x * (X - .03), R, z, R * .5, .05, R * .5, '#c9ccd2', { rz: Math.PI / 2, flat: true, mat: 'chrome' }); }
  // shut lines, sills, handles, mirrors
  for (const x of [1, -1]) { for (const z of old ? [.72, -.24, -.98] : [1.02, -.28, -1.2]) b.box(x * (X - .012), .36, z, .02, belt(z) - .42, .012, '#050506', { flat: true, mat: 'dark' }); b.box(x * (X - .03), .22, 0, .07, .09, m.f - m.r - R * 2.5, '#17181b', { flat: true, mat: 'dark' }); for (const z of old ? [-.1, -.86] : [-.1, -1.04]) b.box(x * (X + .004), belt(z) - .16, z, .025, .028, .17, old ? '#d5d8df' : c, { flat: true, mat: old ? 'chrome' : 'paint' }); b.box(x * (X + .1), belt(.8) + .03, old ? .66 : .86, .16, .13, .09, old ? '#1a1a1e' : c, { mat: 'paint', flat: true }); b.box(x * (X + .1), belt(.8) + .045, (old ? .66 : .86) - .05, .13, .1, .01, '#9aa4ae', { mat: 'chrome', flat: true }); b.box(x * (X - .035), belt(-.2) - .012, -.25, .02, .02, m.f - m.r - .5, old ? '#e8a91a' : '#17181b', { flat: true, mat: old ? 'paint' : 'dark' }); }
  const F = L * .985, y = old ? .66 : S === 'suv' ? .8 : .67;
  if (old) { b.as('chrome', () => { for (const z of [L + .03, -L - .03]) { b.box(0, .42, z, W * .98, .12, .1, '#c9ccd4', { flat: true }); for (const x of [-.45, .45]) b.box(x, .38, z, .07, .2, .13, '#b9bcc4', { flat: true }); } b.box(0, .57, L + .005, W * .8, .23, .03, '#a8abb2', { flat: true }); }); for (let k = 0; k < 5; k++) b.box(0, .585 + k * .042, L + .022, W * .52, .018, .02, '#1b1c20', { flat: true, mat: 'dark' }); }
  else { b.box(0, .27, F - .03, W * .72, .2, .1, '#0c0c0e', { mat: 'dark', flat: true }); b.box(0, y - .16, F - .015, W * .46, .13, .07, '#101114', { mat: 'dark', flat: true }); for (let k = 0; k < 3; k++) b.box(0, y - .14 + k * .04, F + .022, W * .44, .009, .01, '#8d9097', { mat: 'chrome', flat: true }); b.box(0, .3, -F + .01, W * .7, .16, .1, '#0c0c0e', { mat: 'dark', flat: true }); }
  for (const x of [1, -1]) { // lamps, set into the corners
    if (old) { b.geo(wg(), x * .6, y, L + .02, .1, .05, .1, '#ffeccb', { rx: Math.PI / 2, kind: 'glow' }); b.ring(x * .6, y, L + .035, .105, .016, '#d5d8df', { mat: 'chrome' }); b.box(x * .66, .6, -L - .012, .2, .13, .03, '#e0261a', { kind: 'glow' }); b.box(x * .5, .6, -L - .012, .09, .13, .03, '#a86a1c', { mat: 'glass', flat: true }); }
    else { b.box(x * (X * .8 - .16), y - .03, F - .07, .38, .115, .12, '#20242a', { ry: x * .32, mat: 'glass', flat: true }); for (const q of [0, .15]) b.box(x * (X * .8 - .24 + q), y - .005, F - .005 - q * .3, .1, .062, .03, '#fff3dc', { ry: x * .32, kind: 'glow' }); b.box(x * (X * .86 - .2), (S === 'suv' ? .92 : .8), -F + .035, .36, .11, .08, '#7a0f0c', { ry: -x * .26, mat: 'glass', flat: true }); b.box(x * (X * .86 - .19), (S === 'suv' ? .95 : .83), -F + .0, .3, .045, .05, '#ff2a1c', { ry: -x * .26, kind: 'glow' }); }
    b.halo(x * .62, y, L + .1, 1.7, '#ffdf9a'); b.halo(x * .64, .8, -L - .1, .9, '#ff3a2a'); }
  b.box(0, old ? .47 : .42, L + .045 - (old ? 0 : .06), .46, .11, .02, kind === 'taxi' ? '#f0c23a' : '#e8e6da', { flat: true, mat: 'smooth' }); b.box(0, old ? .56 : S === 'suv' ? .68 : .66, -L - .02 + (old ? 0 : .02), .46, .13, .02, kind === 'taxi' ? '#f0c23a' : '#e8e6da', { flat: true, mat: 'smooth' });
  if (kind === 'taxi') { b.box(0, 1.475, -.2, 1.12, .035, 1.05, '#eab022', { flat: true, mat: 'paint' }); b.box(0, 1.5, .1, .34, .13, .14, '#fff2c4', { kind: 'glow' }); for (const x of [.42, -.42]) for (const z of [-.6, .2]) b.box(x, 1.5, z, .02, .09, .02, '#aaa', { mat: 'metal' }); for (const z of [-.6, .2]) b.bar([-.44, 1.59, z], [.44, 1.59, z], .012, '#cfcfd6', { mat: 'chrome' }); }
  if (kind === 'cab') { b.box(0, 1.755, -.2, .5, .15, .2, '#2a2a2c', { mat: 'dark' }); b.sign('TAXI', 0, 1.765, -.095, .46, .13, { bg: '#fff2c4', color: '#17131f', lit: 1.4 }); b.sign('TAXI', 0, 1.765, -.305, .46, .13, { bg: '#fff2c4', color: '#17131f', lit: 1.4, ry: Math.PI }); for (const x of [1, -1]) b.sign('NYC TAXI', x * (X + .004), .62, -.35, .7, .16, { bg: null, color: '#17131f', ry: x * Math.PI / 2, lit: .5 }); }
}
export function bus(b, o) { // o: L, H, W, color, decks, stripe
  const { L, H, W, color } = o; b.as('paint', () => { b.geo(profile('bus' + L + H, s => { const r = .28; s.moveTo(-L, .4); s.lineTo(L, .4); s.lineTo(L, H - r); s.quadraticCurveTo(L, H, L - r, H); s.lineTo(-L + r, H); s.quadraticCurveTo(-L, H, -L, H - r); }, W, 0, 0, .1), 0, 0, 0, 1, 1, 1, color, { flat: true }); if (o.stripe) for (const y of o.stripe) b.box(0, y, 0, W + .02, .14, L * 2 + .02, o.stripeC || '#f2e6d0', { flat: true }); });
  const dy = (H - .5) / o.decks; for (let d = 0; d < o.decks; d++) { const y = .4 + dy * d + dy * .42, h = dy * .4; for (const x of [1, -1]) for (let i = 0; i < Math.floor(L * 1.5); i++) b.win(x * (W / 2 + .012), y, -L + .75 + i * (2 * L - 1.2) / Math.floor(L * 1.5), 1.1, h, '#ffe2b0', { ry: x * Math.PI / 2, lit: .7 }); for (const z of [1, -1]) b.box(0, y - .1, z * (L + .006), W * .88, h * 1.25, .02, '#10151d', { flat: true, mat: 'glass' }); }
  if (o.sign) b.sign(o.sign, 0, .4 + dy * .93, L + .03, W * .7, .32, { bg: '#0d0a14', color: '#ffb52e', lit: 1.5 }); for (const x of [W / 2 - .12, .12 - W / 2]) for (const z of [L * .62, -L * .58]) { b.geo(wg(), x, .52, z, .58, .3, .58, '#0a0a0c', { rz: Math.PI / 2, flat: true, mat: 'dark' }); wheel(b, x + Math.sign(x) * .05, .46, z, .46, .28); } b.box(0, .25, 0, W * .8, .3, L * 1.85, '#0d0d10', { mat: 'dark' });
  for (const x of [W * .36, -W * .36]) { b.geo(wg(), x, .72, L + .03, .14, .05, .14, '#fff1cf', { rx: Math.PI / 2, kind: 'glow' }); b.box(x, .7, -L - .02, .2, .2, .04, '#ff2a1c', { kind: 'glow' }); b.halo(x, .72, L + .2, 1.9, '#ffdf9a'); }
}
