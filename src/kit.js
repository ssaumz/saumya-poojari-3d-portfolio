// World-building kit: everything static is merged into a few meshes, so a whole street costs a handful of draw calls.
import * as THREE from './three.js';
import { LAYER, surface, windowMat, leafMat, U } from './materials.js';

export const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

const cache = {}, unit = (k, f) => cache[k] || (cache[k] = f());
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _v = new THREE.Vector3(), _n = new THREE.Matrix3(), _c = new THREE.Color(), _c2 = new THREE.Color();
const _l = new THREE.Matrix4(), _nl = new THREE.Matrix3(), _u = new THREE.Vector3(), _w = new THREE.Vector3(); let _seed = 1; const _rs = () => { _seed = (_seed * 16807) % 2147483647; return _seed / 2147483647; };
const bag = () => ({ p: [], n: [], c: [], i: [], u: [], mt: [], t: [] });

export class Builder {
  constructor() { this.L = { matte: bag(), glow: bag(), pool: bag(), win: bag(), leaf: bag() }; this.m = new THREE.Matrix4(); this.stack = []; this.signs = []; this.colliders = []; this.halos = []; this.kind = 'matte'; this.mat = 'plaster'; }
  as(mat, fn) { const m = this.mat; this.mat = mat; fn(); this.mat = m; return this; }
  at(x, y, z, ry, fn) { this.stack.push(this.m.clone()); this.m.multiply(new THREE.Matrix4().makeRotationY(ry || 0).setPosition(x, y, z)); fn(); this.m = this.stack.pop(); return this; }
  geo(g, x, y, z, sx, sy, sz, color, o = {}) {
    const kind = o.kind || this.kind, L = this.L[kind], base = L.p.length / 3, P = g.attributes.position, N = g.attributes.normal, I = g.index;
    _l.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), _s.set(sx, sy, sz)); _nl.getNormalMatrix(_l); _m.multiplyMatrices(this.m, _l); _n.getNormalMatrix(_m); _c.set(color); if (o.top) _c2.set(o.top);
    const flat = kind !== 'matte', name = o.mat || (color === '#e8ecff' ? 'snow' : this.mat), layer = LAYER[name] + (LAYER[name] > 19 ? (o.seed ?? _rs()) * .97 : 0), A = o.tex, ou = o.uv ? o.uv[0] : 0, ov = o.uv ? o.uv[1] : 0;
    for (let i = 0; i < P.count; i++) {
      const ly = P.getY(i) + .5; _v.fromBufferAttribute(P, i); _w.copy(_v).applyMatrix4(_l); _v.applyMatrix4(_m); L.p.push(_v.x, _v.y, _v.z);
      _v.fromBufferAttribute(N, i); _u.copy(_v).applyMatrix3(_nl); _v.applyMatrix3(_n).normalize(); L.n.push(_v.x, _v.y, _v.z);
      if (kind === 'matte') { const ax = Math.abs(_u.x), ay = Math.abs(_u.y), az = Math.abs(_u.z); if (ay > ax && ay > az) L.u.push(_w.x + ou, _w.z + ov); else if (ax > az) L.u.push(_w.z + ou, _w.y + ov); else L.u.push(_w.x + ou, _w.y + ov); L.mt.push(layer); }
      const k = flat || o.flat ? 1 : .84 + .16 * clamp(ly, 0, 1), t = o.top ? clamp(ly, 0, 1) : 0;
      L.c.push((_c.r + (_c2.r - _c.r) * t) * k, (_c.g + (_c2.g - _c.g) * t) * k, (_c.b + (_c2.b - _c.b) * t) * k);
    }
    if (I) for (let i = 0; i < I.count; i++) L.i.push(base + I.getX(i)); else for (let i = 0; i < P.count; i++) L.i.push(base + i);
    return this;
  }
  // a pane of glass with a room behind it
  win(x, y, z, w, h, color, o = {}) {
    const L = this.L.win, base = L.p.length / 3, ry = o.ry || 0, cx = Math.cos(ry), sx = Math.sin(ry), sd = o.seed ?? _rs(); _c.set(color); const lum = Math.max(_c.r, _c.g, _c.b); if (lum < .16) _c.setRGB(0, 0, 0); else _c.multiplyScalar(o.lit ?? 1);
    _n.getNormalMatrix(this.m); const n = _v.set(sx, 0, cx).applyMatrix3(_n).normalize().toArray(), t = _v.set(cx, 0, -sx).applyMatrix3(_n).normalize().toArray();
    for (const [a, b] of [[-.5, 0], [.5, 0], [.5, 1], [-.5, 1]]) { _v.set(x + a * w * cx, y + b * h, z - a * w * sx).applyMatrix4(this.m); L.p.push(_v.x, _v.y, _v.z); L.n.push(...n); L.t.push(...t); L.u.push(a + .5, b, w, h); L.c.push(_c.r, _c.g, _c.b, sd); }
    L.i.push(base, base + 1, base + 2, base, base + 2, base + 3); return this;
  }
  // foliage card. cell: 0 broadleaf, 1 palm, 2 snowy pine. pts: strip of [left, right] pairs
  leaf(cell, pts, n, color) {
    const L = this.L.leaf, base = L.p.length / 3; _c.set(color); _n.getNormalMatrix(this.m); pts.forEach(([a, b], i) => { const u = (cell + .015 + .97 * i / (pts.length - 1)) / 3; for (const [q, v] of [[a, 0.01], [b, .99]]) { _v.set(...q).applyMatrix4(this.m); L.p.push(_v.x, _v.y, _v.z); const nn = Array.isArray(n[0]) ? n[i] : n; _v.set(...nn).applyMatrix3(_n).normalize(); L.n.push(_v.x, _v.y, _v.z); L.u.push(u, v); L.c.push(_c.r, _c.g, _c.b); } if (i) L.i.push(base + i * 2 - 2, base + i * 2 - 1, base + i * 2, base + i * 2 - 1, base + i * 2 + 1, base + i * 2); }); return this;
  }
  // y is always the underside, so things stack naturally
  box(x, y, z, w, h, d, c, o) { return this.geo(unit('box', () => new THREE.BoxGeometry(1, 1, 1)), x, y + h / 2, z, w, h, d, c, o); }
  cyl(x, y, z, r, h, c, o = {}) { const n = o.n || 14, t = o.rt ?? 1; return this.geo(unit('c' + n + '_' + t, () => new THREE.CylinderGeometry(t, 1, 1, n)), x, y + h / 2, z, r, h, o.rz2 || r, c, o); }
  ball(x, y, z, r, c, o = {}) { return this.geo(unit('s' + (o.n || 14), () => new THREE.SphereGeometry(1, o.n || 14, Math.ceil((o.n || 14) * .7))), x, y, z, r * (o.sx || 1), r * (o.sy || 1), r * (o.sz || 1), c, o); }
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
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), l = d.length(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), e = new THREE.Euler().setFromQuaternion(q, 'YXZ'), m = A.add(B).multiplyScalar(.5);
    return this.geo(unit('bar' + (o.n || 6), () => new THREE.CylinderGeometry(1, 1, 1, o.n || 6)), m.x, m.y, m.z, r, l, r, c, { ...o, rx: e.x, ry: e.y, rz: e.z });
  }
  pane(x, y, z, w, h, c, o = {}) { if (w * h > .7 && !o.kind && !o.rx && !o.rz && !o.glow) return this.win(x, y, z, w, h, c, o); return this.geo(unit('pane', () => new THREE.PlaneGeometry(1, 1)), x, y + h / 2, z, w, h, 1, c, { kind: 'glow', ...o }); }
  pool(x, z, r, c, y = .06) { // painted light on the ground
    const g = unit('disc', () => { const n = 24, p = [0, 0, 0], N = [0, 1, 0], i = []; for (let k = 0; k <= n; k++) { const a = k / n * 6.2832; p.push(Math.sin(a), 0, Math.cos(a)); N.push(0, 1, 0); if (k) i.push(0, k, k + 1); } const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); b.setIndex(i); return b; });
    const L = this.L.pool, s = L.c.length; this.geo(g, x, y, z, r, 1, r, c, { kind: 'pool' }); for (let k = s + 3; k < L.c.length; k++) L.c[k] = 0; return this;
  }
  halo(x, y, z, size, c) { _v.set(x, y, z).applyMatrix4(this.m); this.halos.push([_v.x, _v.y, _v.z, size, c]); return this; }
  lamp(x, y, z, c, size = 3, r = 4) { this.halo(x, y, z, size, c); return this; }
  solid(x, z, w, d, top, base = 0) { // something the cat bumps into, or can stand on
    _v.set(x, 0, z).applyMatrix4(this.m); const y0 = this.m.elements[13], a = Math.atan2(this.m.elements[8], this.m.elements[0]);
    this.colliders.push({ x: _v.x, z: _v.z, c: Math.cos(a), s: Math.sin(a), w: w / 2, d: d / 2, top: y0 + top, base: y0 + base }); return this;
  }
  sign(text, x, y, z, w, h, o = {}) {
    const lines = Array.isArray(text) ? text : [text], c = document.createElement('canvas'), k = Math.min(110, 1024 / w); c.width = Math.round(w * k); c.height = Math.round(h * k); const g = c.getContext('2d');
    if (o.bg !== null) { g.fillStyle = o.bg || '#2b1a4d'; g.fillRect(0, 0, c.width, c.height); }
    if (o.border) { g.strokeStyle = o.border; g.lineWidth = c.height * .05; g.strokeRect(c.height * .07, c.height * .07, c.width - c.height * .14, c.height * .86 + 0); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; const lh = c.height * (o.border ? .8 : .9) / lines.length, sizes = lines.map((t, i) => { let f = lh * (o.scale?.[i] || .8); const font = v => `${o.weight || 800} ${v}px ${o.font || '"Baloo 2"'}, "Mukta", sans-serif`; g.font = font(f); const mw = c.width * .88, tw = g.measureText(t).width; if (tw > mw) f *= mw / tw; return [font(f), f]; });
    const total = sizes.reduce((s, [, f]) => s + f * 1.02, 0); let yy = c.height / 2 - total / 2;
    lines.forEach((t, i) => { const [font, f] = sizes[i]; g.font = font; g.fillStyle = (o.colors?.[i]) || o.color || '#fff'; g.fillText(t, c.width / 2, yy + f * .58); yy += f * 1.02; });
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    return this.poster(tex, x, y, z, w, h, { ...o, clear: o.bg === null });
  }
  poster(tex, x, y, z, w, h, o = {}) {
    const m = new THREE.Mesh(unit('pane', () => new THREE.PlaneGeometry(1, 1)), new THREE.MeshBasicMaterial({ map: tex, transparent: !!o.clear, color: new THREE.Color().setScalar((o.lit ?? .85) * (o.neon ? 2.2 : 1)), side: o.double ? THREE.DoubleSide : THREE.FrontSide }));
    _m.compose(_p.set(x, y + h / 2, z), _q.setFromEuler(_e.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), _s.set(w, h, 1)).premultiply(this.m); m.applyMatrix4(_m); this.signs.push(m); tex.at = m.position; return m;
  }
  build(o = {}) {
    const g = new THREE.Group();
    for (const k in this.L) {
      const L = this.L[k]; if (!L.p.length) continue; const b = new THREE.BufferGeometry(), F = (n, a, s) => b.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
      F('position', L.p, 3); F('normal', L.n, 3); b.setIndex(L.i); let m;
      if (k === 'matte') { F('color', L.c, 3); F('auv', L.u, 2); F('mat', L.mt, 1); m = surface(); }
      else if (k === 'win') { F('wuv', L.u, 4); F('wtan', L.t, 3); F('wcol', L.c, 4); m = windowMat(); }
      else if (k === 'leaf') { F('color', L.c, 3); F('uv', L.u, 2); m = leafMat(); }
      else { F('color', L.c, 3); m = k === 'glow' ? new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, color: new THREE.Color().setScalar(o.glow ?? 1.7) }) : new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, polygonOffset: true, polygonOffsetFactor: -2, color: new THREE.Color().setScalar(.42) }); }
      const parts = L.i.length > 90000 ? chunks(b, L.i, L.p) : [b]; for (const q of parts) { const mesh = new THREE.Mesh(q, m); if (k === 'matte' || k === 'leaf') { mesh.castShadow = o.cast !== false; mesh.receiveShadow = true; } if (k === 'leaf' && mesh.castShadow) mesh.customDepthMaterial = leafDepth(); if (k === 'pool') mesh.renderOrder = 2; g.add(mesh); g[k] = mesh; } for (const q in L) L[q] = null;
    }
    for (const s of this.signs) g.add(s);
    if (this.halos.length) g.add(halos(this.halos));
    return g;
  }
}

// split a long street into tiles that share vertices, so off-screen parts are skipped
function chunks(b, I, P) {
  const m = new Map(); for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, k = Math.floor(P[a + 2] / 34) + ',' + Math.floor((P[a] + 1000) / 60); let l = m.get(k); if (!l) m.set(k, l = []); l.push(I[i], I[i + 1], I[i + 2]); }
  return [...m.values()].map(l => { const g = new THREE.BufferGeometry(), x = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const n in b.attributes) g.setAttribute(n, b.attributes[n]); for (const i of l) for (let j = 0; j < 3; j++) { const v = P[i * 3 + j]; if (v < x[j]) x[j] = v; if (v > x[j + 3]) x[j + 3] = v; } g.setIndex(l); g.boundingSphere = new THREE.Sphere(new THREE.Vector3((x[0] + x[3]) / 2, (x[1] + x[4]) / 2, (x[2] + x[5]) / 2), Math.hypot(x[3] - x[0], x[4] - x[1], x[5] - x[2]) / 2); return g; });
}
let _ld; const leafDepth = () => _ld || (_ld = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: leafMat().map, alphaTest: .42 }));
export function halos(list) {
  const g = new THREE.BufferGeometry(), c = new THREE.Color();
  g.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap(h => h.slice(0, 3)), 3)); g.setAttribute('size', new THREE.Float32BufferAttribute(list.map(h => h[3]), 1)); g.setAttribute('color', new THREE.Float32BufferAttribute(list.flatMap(h => c.set(h[4]).toArray()), 3));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { px: halos.px },
    vertexShader: 'attribute float size;attribute vec3 color;varying vec3 c;varying float f;uniform float px;void main(){c=color;vec4 v=modelViewMatrix*vec4(position,1.);f=1.-smoothstep(70.,190.,-v.z);gl_Position=projectionMatrix*v;gl_PointSize=min(size*px/-v.z,420.);}',
    fragmentShader: 'varying vec3 c;varying float f;void main(){float d=length(gl_PointCoord-.5)*2.;float a=pow(max(0.,1.-d),2.6)*.2;gl_FragColor=vec4(c*a*f,1.);\n#include <colorspace_fragment>\n}' });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 3; return p;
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

export function sky(o) {
  const u = { top: { value: new THREE.Color(o.top) }, mid: { value: new THREE.Color(o.mid) }, low: { value: new THREE.Color(o.low) }, sun: { value: new THREE.Vector3(...o.sun).normalize() }, sunC: { value: new THREE.Color(o.sunC) }, stars: { value: o.stars }, disc: { value: o.disc }, glow: { value: o.glow }, moon: { value: o.moon ? 1 : 0 } };
  const m = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: u,
    vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `varying vec3 d;uniform vec3 top,mid,low,sun,sunC;uniform float stars,disc,glow,moon;
      float h(vec3 p){return fract(sin(dot(p,vec3(12.98,78.23,37.71)))*43758.5453);}
      float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(vec3(i,1.)),h(vec3(i+vec2(1,0),1.)),f.x),mix(h(vec3(i+vec2(0,1),1.)),h(vec3(i+vec2(1,1),1.)),f.x),f.y);}
      void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(low,mid,smoothstep(0.,.2,y));c=mix(c,top,smoothstep(.12,.62,y));
      float s=max(dot(v,sun),0.);c+=sunC*(pow(s,6.)*.28+pow(s,40.)*.35)*glow;
      vec2 cp=v.xz/(y+.12)*vec2(1.1,2.6);float cl=n2(cp*1.1)*.46+n2(cp*2.5+4.)*.26+n2(cp*5.6)*.14+n2(cp*12.)*.08+n2(cp*26.)*.06;cl=smoothstep(.47,.8,cl)*smoothstep(.02,.16,y)*(1.-smoothstep(.45,.8,y));
      float cd=n2(cp*2.5+4.+sun.xz*.35);c=mix(c,mix(mid*.72+low*.12,sunC*1.15,clamp(.22+.6*pow(s,2.5)+(n2(cp*2.5+4.)-cd)*.9,0.,1.)),cl*(.72-.4*moon));
      vec3 sp=v*95.,g=floor(sp);float st=step(.9935,h(g))*smoothstep(.34,.05,length(fract(sp)-.5))*smoothstep(.08,.45,v.y)*stars;c+=st*(.35+h(g+3.))*(1.-cl);
      float e=smoothstep(cos(disc),cos(disc*.94),s);vec3 dc=sunC*mix(4.6,1.5,moon);if(moon>.5){vec3 r=normalize(cross(sun,vec3(0,1,0)));vec3 up=cross(r,sun);vec2 q=vec2(dot(v,r),dot(v,up))/disc;float k=length(q-vec2(.42,.12));dc*=.55+.45*smoothstep(.78,.86,k);dc-=.06*n2(q*5.);}
      c=mix(c,dc,e);gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` }));
  m.frustumCulled = false; m.renderOrder = -1; m.u = u; return m;
}

// Water. On capable machines it mirrors the city; otherwise it reflects the sky only.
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
  const m = new THREE.Reflector(new THREE.PlaneGeometry(o.size || 3000, o.size || 3000), { shader, textureWidth: 768, textureHeight: 512, clipBias: .002, multisample: 0 }); m.rotation.x = -Math.PI / 2; m.u = m.material.uniforms; const rb = m.onBeforeRender; m.mirror = on => { m.u.mir.value = on ? 1 : 0; m.onBeforeRender = on ? rb : () => {}; }; m.mirror(false); return m;
}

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
// people: modelled parts, tagged so walkers can swing arms and legs
export function figure(b, o, pose = 0) {
  const sk = o.skin || '#8d5a3c', top = o.top || o.body, L = (x, f) => { const a = pose * (x > 0 ? 1 : -1) * .12; f(a); };
  if (o.sari) { b.as('cloth', () => { b.cyl(0, .06, 0, .235, .98, o.body, { rt: .72, n: 16 }); b.cyl(0, 1.0, 0, .175, .46, top, { rt: 1.05, n: 14, rz2: .13 }); b.box(.02, .95, .02, .3, .62, .3, o.body, { rz: .42, flat: true }); b.box(-.17, .75, -.16, .22, .78, .05, o.body, { rx: .08, flat: true }); }); }
  else L(1, () => { for (const x of [.095, -.095]) b.as('cloth', () => { b.cyl(x, .5, 0, .095, .5, o.body, { n: 10, rt: 1.12 }); b.cyl(x, .07, 0, .07, .46, o.body, { n: 10, rt: 1.3 }); b.box(x, 0, .05, .11, .09, .27, o.shoe || '#1a1518', { mat: 'smooth' }); }); });
  if (!o.sari) b.as('cloth', () => { b.cyl(0, .93, 0, .185, .3, o.coat ? top : o.body, { rt: .95, n: 14, rz2: .125 }); b.cyl(0, 1.02, 0, .168, .36, top, { rt: 1.1, n: 18, rz2: .125 }); b.ball(0, 1.37, 0, .205, top, { sy: .56, sz: .66, n: 18 }); if (o.kurta) b.cyl(0, .58, 0, .235, .5, top, { rt: .78, n: 14, rz2: .16 }); if (o.coat) b.cyl(0, .62, 0, .235, .45, top, { rt: .84, n: 14, rz2: .165 }); });
  for (const x of [1, -1]) { b.ball(x * .192, 1.385, 0, .068, top, { n: 12, mat: 'cloth' }); b.bar([x * .2, 1.39, 0], [x * .246, 1.13, -.02], .05, top, { n: 10, mat: 'cloth' }); b.bar([x * .246, 1.14, -.02], [x * .238, .88, .09], .041, o.short ? sk : top, { n: 9, mat: o.short ? 'skin' : 'cloth' }); b.ball(x * .238, .85, .1, .046, sk, { n: 9, mat: 'skin', sy: 1.2 }); }
  b.as('skin', () => { b.cyl(0, 1.46, 0, .062, .14, sk, { n: 10 }); b.ball(0, 1.7, .012, .118, sk, { n: 16, sy: 1.22 }); b.ball(0, 1.685, .13, .018, sk, { n: 8 }); }); b.as('cloth', () => { const h = o.hair || '#17110f'; b.ball(0, 1.745, -.022, .128, h, { n: 16, sy: 1.02 }); if (o.sari || o.long) { b.ball(0, 1.58, -.085, .085, h, { n: 12, sy: 1.7, sz: .6 }); } });
  if (o.hat) { b.ball(0, 1.77, 0, .145, o.hat, { n: 16, sy: .8, mat: 'paint' }); b.cyl(0, 1.76, .05, .165, .02, o.hat, { n: 18, mat: 'paint' }); } if (o.beanie) { b.ball(0, 1.79, -.01, .137, o.beanie, { n: 14, sy: .9, mat: 'cloth' }); b.ball(0, 1.92, -.01, .04, o.beanie, { n: 8, mat: 'cloth' }); } if (o.scarf) b.ring(0, 1.5, 0, .1, .045, o.scarf, { rx: 1.57, mat: 'cloth' }); if (o.bag) { b.box(-.29, .82, 0, .1, .28, .3, o.bag, { mat: 'cloth' }); b.bar([-.28, 1.1, 0], [.12, 1.47, 0], .014, o.bag); }
}
export function person(b, x, z, ry, o) { b.at(x, 0, z, ry, () => { figure(b, o, 1); b.solid(0, 0, .5, .5, 1.85); }); }
// a crowd: one mesh per outfit, legs and arms swing in the vertex shader
export function crowd(outfits, per) {
  return outfits.map(o => { const b = new Builder(); figure(b, o); const g = b.build().matte.geometry, P = g.attributes.position, l = new Float32Array(P.count); for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i); l[i] = Math.abs(x) > .2 && y < 1.5 && y > .78 ? -Math.sign(x) * 2 : y < .93 && !o.sari ? Math.sign(x) : 0; } g.setAttribute('limb', new THREE.BufferAttribute(l, 1)); g.setAttribute('phase', new THREE.InstancedBufferAttribute(Float32Array.from({ length: per }, () => Math.random() * 6.28), 1));
    const base = surface(), m = new THREE.MeshStandardMaterial({ vertexColors: true }); m.onBeforeCompile = s => { base.onBeforeCompile(s); s.uniforms.ct = U.t; s.vertexShader = 'attribute float limb,phase;uniform float ct;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position;{float w=sin(ct*6.2+phase);float pv=abs(limb)>1.5?1.44:.93;float a=w*limb*(abs(limb)>1.5?.24:.52);float kn=limb!=0.&&abs(limb)<1.5&&position.y<.52?max(0.,-cos(ct*6.2+phase)*limb)*.75:0.;if(kn>0.){vec2 k=transformed.yz-vec2(.5,0.);k=mat2(cos(kn),-sin(kn),sin(kn),cos(kn))*k;transformed.yz=k+vec2(.5,0.);}vec2 q=transformed.yz-vec2(pv,0.);transformed.yz=mat2(cos(a),-sin(a),sin(a),cos(a))*q+vec2(pv,0.);transformed.y+=abs(cos(ct*6.2+phase))*.025;}').replace('vA=auv;', 'vA=auv;').replace('vW=(modelMatrix*vec4(position,1.)).xyz', 'vW=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz'); }; m.customProgramCacheKey = () => 'crowd';
    const im = new THREE.InstancedMesh(g, m, per); im.castShadow = true; im.frustumCulled = false; im.count = per; return im; });
}
// smooth normals across shallow edges, keep hard ones
export function soften(g, deg = 38) {
  const n = g.index ? g.toNonIndexed() : g; n.computeVertexNormals(); const P = n.attributes.position, N = n.attributes.normal, map = new Map(), lim = Math.cos(deg * Math.PI / 180), out = new Float32Array(N.count * 3); for (let i = 0; i < P.count; i++) { const k = [P.getX(i), P.getY(i), P.getZ(i)].map(v => Math.round(v * 500)).join(); (map.get(k) || map.set(k, []).get(k)).push(i); }
  for (const l of map.values()) for (const i of l) { let x = 0, y = 0, z = 0; const a = N.getX(i), b = N.getY(i), c = N.getZ(i); for (const j of l) { const d = N.getX(j), e = N.getY(j), f = N.getZ(j); if (a * d + b * e + c * f > lim) { x += d; y += e; z += f; } } const q = Math.hypot(x, y, z) || 1; out.set([x / q, y / q, z / q], i * 3); } n.setAttribute('normal', new THREE.BufferAttribute(out, 3)); return n;
}
export function crate(b, x, y, z, s, c, ry = 0) { b.at(x, y, z, ry, () => { b.box(0, 0, 0, s, s, s, c, { mat: 'wood' }); b.box(0, 0, 0, s * 1.03, s * .12, s * 1.03, '#6b4327'); b.box(0, s * .88, 0, s * 1.03, s * .12, s * 1.03, '#6b4327'); b.solid(0, 0, s, s, s); }); }
export function screen(w, h, draw, fps = 12) { // an animated display
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; let last = -1;
  tex.tick = t => { if (t - last < 1 / fps) return; last = t; draw(g, w, h, t); tex.needsUpdate = true; }; tex.tick(0); return tex;
}

export const tickNear = (ticks, t, cat) => { for (const k of ticks) if (k.at.distanceToSquared(cat.group.position) < 1600) k.tick(t); };

// ── vehicles, built from side profiles like the real thing ──
let _wg; const wg = () => _wg || (_wg = new THREE.CylinderGeometry(1, 1, 1, 22));
export function wheel(b, x, y, z, r, w = .22) { const s = Math.sign(x) || 1; b.geo(wg(), x, y, z, r, w, r, '#15151a', { rz: Math.PI / 2, flat: true, mat: 'dark' }); b.geo(wg(), x + s * w * .06, y, z, r * .62, w, r * .62, '#b9bcc4', { rz: Math.PI / 2, flat: true, mat: 'chrome' }); b.geo(wg(), x + s * w * .1, y, z, r * .2, w, r * .2, '#55565c', { rz: Math.PI / 2, flat: true, mat: 'chrome' }); }
const prof = {}; function profile(key, pts, width, taper = 0, y0 = 0, bev = .05) { return prof[key] || (prof[key] = (() => { const s = new THREE.Shape(); pts(s); const g = new THREE.ExtrudeGeometry(s, { depth: width - bev * 2, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 3, curveSegments: 12 }); g.translate(0, 0, -(width - bev * 2) / 2); g.rotateY(-Math.PI / 2); const P = g.attributes.position; if (taper) for (let i = 0; i < P.count; i++) { const k = 1 - Math.max(0, P.getY(i) - y0) * taper; P.setX(i, P.getX(i) * k); } return soften(g); })()); }
const arches = (s, A, y, r) => { for (const a of A) { s.lineTo(a + r, y); s.absarc(a, y, r, 0, Math.PI, false); } };
export function car(b, kind) {
  const D = { taxi: { L: 2.05, body: '#121216', roof: '#f0b41c', hood: .98, boxy: 1 }, cab: { L: 2.25, body: '#f2b01a', roof: '#f2b01a', hood: .94 } }[kind] || { L: 2.2, body: kind, roof: kind, hood: .95 }, L = D.L, bx = D.boxy, f = L * .62, W = 1.74, k = kind === 'taxi' ? 'tx' : 'cb';
  b.as('paint', () => {
    b.geo(profile(k + 'body', s => { s.moveTo(-L + .03, .36); s.lineTo(L - .02, .34); s.quadraticCurveTo(L + .03, .55, L - .06, .74); s.quadraticCurveTo(L - .1, .85, L - .45, .88); s.lineTo(L * .42, D.hood); s.lineTo(-L * .56, D.hood + .02); s.quadraticCurveTo(-L + .25, D.hood, -L + .05, D.hood - .06); s.quadraticCurveTo(-L - .04, .7, -L + .03, .36); }, W, .06, .6, .07), 0, 0, 0, 1, 1, 1, D.body, { flat: true });
    b.geo(profile(k + 'roof', s => { const h = bx ? 1.52 : 1.47; s.moveTo(-L * .43, h - .09); s.quadraticCurveTo(-L * .3, h + .02, -L * .1, h + .02); s.lineTo(L * .08, h + .01); s.quadraticCurveTo(L * .2, h, L * .26, h - .1); }, W * .84, .16, 1.2, .04), 0, 0, 0, 1, 1, 1, D.roof, { flat: true });
  });
  b.geo(profile(k + 'glass', s => { const h = bx ? 1.47 : 1.42; s.moveTo(-L * .56, .9); s.lineTo(-L * .4, h - .04); s.lineTo(L * .22, h - .04); s.lineTo(L * .43, .9); }, W * .9, .24, .9, .03), 0, 0, 0, 1, 1, 1, '#10151d', { flat: true, mat: 'glass' });
  const pil = (z0, z1) => { for (const x of [1, -1]) b.bar([x * W * .452, .93, z0], [x * W * .39, 1.45, z1], .032, D.body, { mat: 'paint' }); }; pil(L * .43, L * .23); pil(-L * .02, -L * .03); pil(-L * .55, -L * .41);
  if (kind === 'taxi') { b.box(0, .79, 0, W + .015, .035, L * 1.9, '#e8a91a', { flat: true, mat: 'paint' }); b.box(0, 1.55, .1, .42, .16, .16, '#fff2c4', { kind: 'glow' }); for (const x of [.32, -.32]) { b.bar([x * 1.6, 1.56, -.7], [x * 1.6, 1.56, .3], .015, '#cfcfd6', { mat: 'chrome' }); } }
  if (kind === 'cab') { b.box(0, 1.5, 0, .6, .2, .22, '#fff2c4', { kind: 'glow' }); b.sign('TAXI', 0, 1.51, .115, .5, .17, { bg: '#fff2c4', color: '#17131f' }); for (const x of [1, -1]) for (let i = 0; i < 9; i++) b.box(x * (W / 2 + .003), .74 + (i % 2) * .06, -.72 + i * .18, .012, .06, .18, '#17131f', { flat: true, mat: 'smooth' }); }
  b.as('chrome', () => { b.box(0, .42, L - .0, W * .96, .11, .1, '#c9ccd4', { flat: true }); b.box(0, .42, -L, W * .96, .11, .1, '#c9ccd4', { flat: true }); for (const x of [1, -1]) { b.box(x * (W / 2 + .012), .82, .28, .02, .035, .17, '#d5d8df', { flat: true }); b.box(x * (W / 2 + .012), .82, -.62, .02, .035, .17, '#d5d8df', { flat: true }); b.box(x * (W / 2 + .1), .98, L * .36, .17, .12, .07, D.body, { mat: 'paint' }); } }); b.box(0, .58, L - .04, W * .56, .2, .08, '#20222a', { flat: true, mat: 'metal' }); b.box(0, .5, L + .035, .5, .13, .02, '#f4e9b0', { flat: true, mat: 'smooth' }); b.box(0, .56, -L - .03, .5, .13, .02, '#f4e9b0', { flat: true, mat: 'smooth' }); b.box(0, .2, 0, W * .86, .3, L * 1.8, '#0d0d10', { mat: 'dark' });
  for (const x of [W / 2 - .13, .13 - W / 2]) for (const z of [f, -f]) { b.geo(wg(), x, .36, z, .42, .3, .42, '#0a0a0c', { rz: Math.PI / 2, flat: true, mat: 'dark' }); wheel(b, x + Math.sign(x) * .05, .335, z, .335); }
  for (const x of [.6, -.6]) { b.geo(wg(), x, .66, L - .03, .13, .1, .13, '#fff1cf', { rx: Math.PI / 2, kind: 'glow' }); b.box(x * 1.12, .62, -L + .0, .26, .15, .07, '#ff2a1c', { kind: 'glow' }); b.halo(x, .66, L + .12, 1.6, '#ffdf9a'); b.halo(x, .66, -L - .1, .8, '#ff3a2a'); }
}
export function bus(b, o) { // o: L, H, W, color, decks, stripe
  const { L, H, W, color } = o; b.as('paint', () => { b.geo(profile('bus' + L + H, s => { const r = .28; s.moveTo(-L, .4); s.lineTo(L, .4); s.lineTo(L, H - r); s.quadraticCurveTo(L, H, L - r, H); s.lineTo(-L + r, H); s.quadraticCurveTo(-L, H, -L, H - r); }, W, 0, 0, .1), 0, 0, 0, 1, 1, 1, color, { flat: true }); if (o.stripe) for (const y of o.stripe) b.box(0, y, 0, W + .02, .14, L * 2 + .02, o.stripeC || '#f2e6d0', { flat: true }); });
  const dy = (H - .5) / o.decks; for (let d = 0; d < o.decks; d++) { const y = .4 + dy * d + dy * .42, h = dy * .4; for (const x of [1, -1]) for (let i = 0; i < Math.floor(L * 1.5); i++) b.win(x * (W / 2 + .012), y, -L + .75 + i * (2 * L - 1.2) / Math.floor(L * 1.5), 1.1, h, '#ffe2b0', { ry: x * Math.PI / 2, lit: .7 }); for (const z of [1, -1]) b.box(0, y - .1, z * (L + .006), W * .88, h * 1.25, .02, '#10151d', { flat: true, mat: 'glass' }); }
  if (o.sign) b.sign(o.sign, 0, .4 + dy * .93, L + .03, W * .7, .32, { bg: '#0d0a14', color: '#ffb52e', lit: 1.5 }); for (const x of [W / 2 - .12, .12 - W / 2]) for (const z of [L * .62, -L * .58]) { b.geo(wg(), x, .52, z, .58, .3, .58, '#0a0a0c', { rz: Math.PI / 2, flat: true, mat: 'dark' }); wheel(b, x + Math.sign(x) * .05, .46, z, .46, .28); } b.box(0, .25, 0, W * .8, .3, L * 1.85, '#0d0d10', { mat: 'dark' });
  for (const x of [W * .36, -W * .36]) { b.geo(wg(), x, .72, L + .03, .14, .05, .14, '#fff1cf', { rx: Math.PI / 2, kind: 'glow' }); b.box(x, .7, -L - .02, .2, .2, .04, '#ff2a1c', { kind: 'glow' }); b.halo(x, .72, L + .2, 1.9, '#ffdf9a'); }
}
