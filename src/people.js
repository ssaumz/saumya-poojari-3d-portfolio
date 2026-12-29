// People. Each outfit is modelled as cloth over a body from distance fields, skinned to a 17-bone skeleton,
// and drawn instanced. Movement is baked once into a small texture that the vertex shader reads.
import * as THREE from './three.js';
import { J, NAMES, ID, P } from './body.js';
import { surface } from './materials.js';

const { sin, cos, abs, max, min, exp, PI } = Math, TAU = PI * 2, NB = NAMES.length, clamp = (x, a, b) => max(a, min(b, x));

// ── movement ──
const FR = 64, CLIPS = {}, G = (p, c, w) => { let d = abs(p - c) % 1; if (d > .5) d = 1 - d; return exp(-d * d / (2 * w * w)); }, D = PI / 180;
// one leg of a walk, from gait-lab averages: hip, knee and ankle angles over the stride, 0 = heel strike
const step = (R, s, p, k = 1) => { const hip = (11 + 20 * cos(TAU * (p + .05)) - 3 * cos(TAU * 2 * p)) * k, knee = 5 + (13 * G(p, .14, .06) + 57 * G(p, .73, .085)) * k, ank = (-7 * G(p, .06, .035) + 9 * G(p, .42, .11) - 19 * G(p, .62, .055) + 3 * G(p, .85, .08)) * k; R['leg' + s] = [-hip * D, 0, 0]; R['shin' + s] = [knee * D, 0, 0]; R['foot' + s] = [-ank * D, 0, 0]; };
const DOWN = 29 * D; // turns the rest arms to hang by the sides
const arms = (R, l, r, el = 14, er = 14, out = 1.5) => { R.armL = [-l * D, 0, -DOWN + out * D]; R.armR = [-r * D, 0, DOWN - out * D]; R.foreL = [-el * D, 0, 8 * D]; R.foreR = [-er * D, 0, -8 * D]; };
const clip = (name, f) => { CLIPS[name] = { row: Object.keys(CLIPS).length * FR, f }; };
clip('walk', p => { const R = {}, c = cos(TAU * p), w = sin(TAU * p); step(R, 'L', p); step(R, 'R', (p + .5) % 1); R.pelvis = [2 * D, 4.5 * D * -c, 2.6 * D * sin(TAU * p + .5)]; R.spine = [2 * D, 3 * D * c, -2 * D * w]; R.chest = [1 * D, 6 * D * c, 0]; R.neck = [-2 * D, -2.5 * D * c, 0]; R.head = [-1 * D, -2 * D * c, 0]; arms(R, -20 * c + 2, 20 * c + 2, 18 - 10 * c, 18 + 10 * c); return R; });
clip('stroll', p => { const R = {}, c = cos(TAU * p), w = sin(TAU * p); step(R, 'L', p, .86); step(R, 'R', (p + .5) % 1, .86); R.pelvis = [1 * D, 5 * D * -c, 4.4 * D * sin(TAU * p + .5)]; R.spine = [1 * D, 3 * D * c, -3.6 * D * w]; R.chest = [0, 5 * D * c, 0]; R.neck = [0, -2 * D * c, 0]; R.head = [2 * D, -2 * D * c, 0]; arms(R, -14 * c, 6, 14 - 6 * c, 78); R.armR = [-12 * D, 0, DOWN - 2 * D]; R.foreR = [-92 * D, 0, 24 * D]; return R; }); // one arm carrying a bag strap
const rest = (p, side = 1) => { const R = {}, b = sin(TAU * p), s = side; R.pelvis = [0, 4 * D * s, (-3.2 + .5 * b) * D * s]; R.spine = [1.4 * D * b, 0, 2.4 * D * s]; R.chest = [1.6 * D * b, 0, 1.8 * D * s]; R.neck = [2 * D, 0, 0]; R.legL = [-1 * D, 0, (s > 0 ? 3 : 6) * D]; R.legR = [-1 * D, 0, (s > 0 ? -6 : -3) * D]; R['leg' + (s > 0 ? 'R' : 'L')][0] = -9 * D; R['shin' + (s > 0 ? 'R' : 'L')] = [13 * D, 0, 0]; R['foot' + (s > 0 ? 'R' : 'L')] = [-4 * D, 0, 0]; arms(R, 2 + b, 4 - b, 16, 20); return R; };
clip('stand', p => { const R = rest(p); R.head = [2 * D * sin(TAU * p + 1), (13 * sin(TAU * p) + 5 * sin(TAU * 2 * p)) * D, 0]; return R; });
clip('phone', p => { const R = rest(p, -1); R.neck = [16 * D, 0, 0]; R.head = [20 * D, 4 * D * sin(TAU * p), 0]; R.armR = [-26 * D, 18 * D, DOWN - 6 * D]; R.foreR = [-104 * D, 0, 26 * D]; return R; });
clip('talk', p => { const R = rest(p), a = sin(TAU * p * 2), b = sin(TAU * p * 3 + 1), k = .55 + .45 * sin(TAU * p); R.armL = [(-24 - 9 * a) * D * k, 10 * D, -DOWN + 9 * D]; R.foreL = [(-66 - 16 * b) * D * k - 14 * D, 0, -16 * D * k]; R.armR = [(-20 - 8 * b) * D, -8 * D, DOWN - 8 * D]; R.foreR = [(-58 + 14 * a) * D, 0, 14 * D]; R.head = [4 * D * a, 9 * D * sin(TAU * p), 3 * D * b]; return R; });
clip('sit', p => { const b = sin(TAU * p), R = { pelvis: [-6 * D, 0, 0], spine: [(9 + b) * D, 0, 0], chest: [(7 + b) * D, 0, 0], neck: [2 * D, 0, 0], head: [-3 * D, (16 * sin(TAU * p) + 7 * sin(TAU * 3 * p)) * D, 0], legL: [-84 * D, 0, 7 * D], legR: [-82 * D, 0, -6 * D], shinL: [82 * D, 0, 0], shinR: [88 * D, 0, 0], footL: [2 * D, 0, 0], footR: [-4 * D, 0, 0] }; arms(R, 28, 26, 50, 54, 4); R.foreL[2] = -14 * D; R.foreR[2] = 14 * D; return R; });
clip('serve', p => { const a = cos(TAU * p * 2), b = sin(TAU * p * 2), R = rest(p); R.spine = [10 * D, 4 * D * b, 0]; R.chest = [9 * D, 3 * D * b, 0]; R.neck = [10 * D, 0, 0]; R.head = [8 * D, 6 * D * sin(TAU * p), 0]; R.armL = [(-34 - 4 * a) * D, 0, -DOWN + 7 * D]; R.foreL = [-62 * D, 0, -10 * D]; R.armR = [(-42 + 9 * a) * D, 9 * b * D, DOWN - 5 * D]; R.foreR = [(-56 - 8 * b) * D, 0, 12 * D]; return R; });
clip('ride', p => { const b = sin(TAU * p), R = { pelvis: [2 * D, 0, 0], spine: [(8 + b) * D, 0, 0], chest: [6 * D, 0, 0], neck: [-4 * D, 0, 0], head: [-6 * D, 5 * D * b, 0], legL: [-78 * D, 0, 12 * D], legR: [-78 * D, 0, -12 * D], shinL: [76 * D, 0, 0], shinR: [76 * D, 0, 0] }; arms(R, 54, 54, 26, 26, 6); return R; });

let bones; function bakeClips() {
  if (bones) return bones; const names = Object.keys(CLIPS), H = names.length * FR, data = new Float32Array(NB * 3 * H * 4), W = {}, R = new THREE.Matrix4(), L = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3(), feet = []; for (const s of 'LR') for (const z of [-.075, .16]) feet.push([ID['foot' + s], P('foot' + s)[0], 0, z]);
  names.forEach((nm, ci) => { for (let f = 0; f < FR; f++) {
    const pose = CLIPS[nm].f(f / FR), M = []; for (const n of NAMES) { const [par, x, y, z] = J[n], q = par ? P(par) : [0, 0, 0], r = pose[n] || [0, 0, 0]; L.compose(v.set(x - q[0], y - q[1], z - q[2]), Q.setFromEuler(E.set(r[0], r[1], r[2], 'YXZ')), one); W[n] = par ? new THREE.Matrix4().multiplyMatrices(W[par], L) : L.clone(); M.push(new THREE.Matrix4().multiplyMatrices(W[n], R.makeTranslation(-x, -y, -z))); }
    let low = 9; for (const [b, x, y, z] of feet) low = min(low, v.set(x, y, z).applyMatrix4(M[b]).y); if (nm === 'sit' || nm === 'ride') low = v.set(0, .84, 0).applyMatrix4(M[0]).y; // seats at height 0, feet always on the ground
    M.forEach((m, b) => { const e = m.elements; for (let r = 0; r < 3; r++) data.set([e[r], e[4 + r], e[8 + r], e[12 + r] - (r === 1 ? low : 0)], ((ci * FR + f) * NB * 3 + b * 3 + r) * 4); });
  } });
  bones = new THREE.DataTexture(data, NB * 3, H, THREE.RGBAFormat, THREE.FloatType); bones.needsUpdate = true; return bones;
}

// ── drawing ──
const SKIN = `mat4 pose(){int row=int(ia.x)+int(fract(ia.y)*${FR}.);mat4 m=mat4(0.);for(int j=0;j<4;j++){float w=bw[j];if(w<.004)continue;int c=int(bi[j]+.5)*3;vec4 a=texelFetch(bones,ivec2(c,row),0),b=texelFetch(bones,ivec2(c+1,row),0),d=texelFetch(bones,ivec2(c+2,row),0);m+=w*transpose(mat4(a,b,d,vec4(0.,0.,0.,1.)));}return m/m[3][3];}\n`;
const HEAD = 'attribute vec4 im,ia,ic;attribute vec2 id;attribute vec4 bi,bw;attribute float slot;uniform sampler2D bones;\n', PLACE = 'mat4 bp=pose();{float cy=cos(im.w),sy=sin(im.w);bp=mat4(cy,0.,-sy,0.,0.,1.,0.,0.,sy,0.,cy,0.,im.xyz,1.)*mat4(ia.z,0.,0.,0.,0.,ia.z,0.,0.,0.,0.,ia.z,0.,0.,0.,0.,1.)*bp;}\n';
let mats; function materials() {
  if (mats) return mats; const base = surface(), col = new THREE.MeshStandardMaterial({ vertexColors: true }), dep = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), tb = { value: bakeClips() };
  col.onBeforeCompile = s => { base.onBeforeCompile(s); s.uniforms.bones = tb; s.vertexShader = HEAD + SKIN + 'vec3 unpack(float v){return vec3(floor(v/65536.),mod(floor(v/256.),256.),mod(v,256.))/255.;}\n' + s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n{int q=int(slot+.5);if(q<6){vec3 t=unpack(q==0?ic.x:q==1?ic.y:q==2?ic.z:q==3?ic.w:q==4?id.x:id.y);vColor.rgb*=t*t;}}').replace('#include <beginnormal_vertex>', PLACE + 'vec3 objectNormal=normalize(mat3(bp)*normal);').replace('#include <begin_vertex>', 'vec3 transformed=(bp*vec4(position,1.)).xyz;').replace('vW=(modelMatrix*vec4(position,1.)).xyz', 'vW=(modelMatrix*vec4(transformed,1.)).xyz');
    s.fragmentShader = s.fragmentShader.replace('totalEmissiveRadiance+=gEm;', 'if(vMat>13.5&&vMat<14.5){float nv=clamp(dot(normalize(vNormal),normalize(vViewPosition)),0.,1.);totalEmissiveRadiance+=diffuseColor.rgb*vec3(.05,.018,.011)*(1.+1.5*pow(1.-nv,2.));}'); };
  col.customProgramCacheKey = () => 'people'; dep.onBeforeCompile = s => { s.uniforms.bones = tb; s.vertexShader = HEAD + SKIN + s.vertexShader.replace('#include <begin_vertex>', PLACE + 'vec3 transformed=(bp*vec4(position,1.)).xyz;'); }; dep.customProgramCacheKey = () => 'peopleDepth'; return (mats = { col, dep });
}
const geos = {}, C = new THREE.Color(), pack = c => { C.set(c); const q = v => Math.round(Math.sqrt(clamp(v, 0, 1)) * 255); return q(C.r) * 65536 + q(C.g) * 256 + q(C.b); };
// from the short outfit notes used in the city files to a modelled outfit
function describe(o) {
  const fem = o.fem ?? !!(o.sari || o.long || o.kurti), top = o.sari ? 'sari' : o.hat ? 'vest' : o.coat ? (o.puffer ? 'puffer' : 'coat') : o.kurti ? 'kurti' : o.kurta ? 'kurta' : o.short ? 'tee' : 'shirt';
  return { fem, top, sleeve: o.sari ? .3 : o.short ? .34 : top === 'kurti' ? .72 : 1, hair: fem ? (o.bun || o.sari ? 'bun' : 'long') : 'short', beard: !!o.beard, hat: o.hat ? 'helmet' : o.beanie ? 'beanie' : '', scarf: !!o.scarf, bag: !!o.bag, wide: !!o.wide };
}
const key = k => Object.values(k).join('|'), kits = {};
// Outfits are sewn in a background worker, simple versions first. Until one is ready its wearers stay out of sight.
let crew; const queue = []; let busy = 0;
const order = (kit, l) => { queue.push([kit, l]); queue.sort((a, b) => b[1] - a[1]); pump(); };
function pump() {
  crew ||= Array.from({ length: Math.min(3, Math.max(1, (navigator.hardwareConcurrency || 2) - 2)) }, () => { const w = new Worker(new URL('./tailor.worker.js', import.meta.url), { type: 'module' }); w.free = true; w.onmessage = ({ data: [id, l, g] }) => { kits[id].lod[l] = geometry(g); w.free = true; busy--; pump(); }; return w; });
  for (const w of crew) if (w.free && queue.length) { const [kit, l] = queue.shift(); w.free = false; busy++; w.postMessage([kit.id, kit.k, l]); }
}
export const wardrobe = { get left() { return queue.length + busy; } };
function geometry(o) { const g = new THREE.BufferGeometry(), F = (n, a, k) => g.setAttribute(n, new THREE.BufferAttribute(a, k)); F('position', o.p, 3); F('normal', o.n, 3); F('color', o.c, 3); F('slot', o.s, 1); F('mat', o.m, 1); F('auv', o.u, 2); F('bi', o.bi, 4); F('bw', o.bw, 4); g.setIndex(new THREE.BufferAttribute(o.i, 1)); return g; }
export function kitOf(o) { const k = describe(o), id = key(k); if (!kits[id]) { kits[id] = { id, k, lod: [null, null] }; order(kits[id], 1); order(kits[id], 0); } return kits[id]; }

const fr = new THREE.Frustum(), pv = new THREE.Matrix4(), sph = new THREE.Sphere(new THREE.Vector3(), 1.1);
const phone = matchMedia('(pointer:coarse)').matches, NEAR = phone ? 6.5 : 11, FAR = phone ? 70 : 95;
export class People {
  constructor() { this.group = new THREE.Group(); this.list = []; this.sets = new Map(); }
  // o: outfit. clip: walk, stroll, stand, phone, talk, sit, serve or ride
  add(o, x, y, z, ry, clip = 'stand', size = 1, seed = this.list.length * .377 % 1) {
    const kit = kitOf(o), acc = o.hat || o.beanie || o.scarf || o.bag || '#3a3a40', p = { x, y, z, ry, clip, size, phase: seed, rate: 1 / (5 + seed * 4), kit, ic: [o.skin || '#8d5a3c', o.top || o.body, o.body, o.hair || '#17110f'].map(pack), id: [acc, o.shoe || '#241f20'].map(pack), hide: false }; this.list.push(p); return p;
  }
  set(kit, l) {
    const id = kit.id + l; let s = this.sets.get(id); if (s) return s; const src = kit.lod[l], g = new THREE.InstancedBufferGeometry(), N = 48; for (const n in src.attributes) g.setAttribute(n, src.attributes[n]); g.setIndex(src.index); const A = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    const { col, dep } = materials(), m = new THREE.Mesh(g, col); m.customDepthMaterial = dep; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; s = { m, g, N, im: A('im', 4), ia: A('ia', 4), ic: A('ic', 4), id: A('id', 2), n: 0 }; this.sets.set(id, s); this.group.add(m); return s;
  }
  update(dt, camera, sun) {
    for (const s of this.sets.values()) s.n = 0; fr.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
    for (const p of this.list) {
      p.phase = (p.phase + dt * p.rate) % 1; if (p.hide) continue; const d = Math.hypot(p.x - cx, p.y + 1 - cy, p.z - cz); if (d > FAR || d < 1.1) continue; sph.center.set(p.x, p.y + .9, p.z); sph.radius = d < 30 ? 3.4 : 1.2; if (!fr.intersectsSphere(sph)) continue;
      let l = d < NEAR ? 0 : 1; if (!p.kit.lod[l]) l = 1 - l; if (!p.kit.lod[l]) continue; const s = this.set(p.kit, l); if (s.n >= s.N) continue; const i = s.n++; s.im.setXYZW(i, p.x, p.y, p.z, p.ry); s.ia.setXYZW(i, CLIPS[p.clip].row, p.phase, p.size, 0); s.ic.setXYZW(i, ...p.ic); s.id.setXY(i, ...p.id);
    }
    for (const s of this.sets.values()) { s.g.instanceCount = s.n; s.m.visible = s.n > 0; if (s.n) for (const a of [s.im, s.ia, s.ic, s.id]) { a.clearUpdateRanges(); a.addUpdateRange(0, s.n * a.itemSize); a.needsUpdate = true; } }
  }
}
