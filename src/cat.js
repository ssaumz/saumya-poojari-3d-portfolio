// The cat: one smooth skinned mesh grown from a distance field, plus a procedural rig.
import * as THREE from './three.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// name, parent, rest position (world units, +z is forward)
const BONES = [
  ['hips', null, 0, .58, -.30], ['spine', 'hips', 0, .60, -.08], ['chest', 'spine', 0, .59, .16],
  ['neck', 'chest', 0, .68, .36], ['head', 'neck', 0, .90, .50],
  ['t0', 'hips', 0, .64, -.46], ['t1', 't0', 0, .70, -.60], ['t2', 't1', 0, .80, -.72],
  ['t3', 't2', 0, .93, -.79], ['t4', 't3', 0, 1.07, -.80], ['t5', 't4', 0, 1.20, -.76],
];
for (const [s, x] of [['L', 1], ['R', -1]]) BONES.push(
  ['fu' + s, 'chest', .105 * x, .52, .28], ['fl' + s, 'fu' + s, .11 * x, .30, .235], ['fp' + s, 'fl' + s, .11 * x, .075, .27],
  ['hu' + s, 'hips', .11 * x, .54, -.30], ['hl' + s, 'hu' + s, .125 * x, .32, -.22], ['hp' + s, 'hl' + s, .12 * x, .15, -.40], ['ht' + s, 'hp' + s, .12 * x, .045, -.36],
);
// bone, a, b, radius a, radius b, blend
const PRIMS = [
  ['hips', [0, .565, -.36], [0, .575, -.16], .165, .165, .06], ['spine', [0, .57, -.12], [0, .565, .08], .16, .165, .08],
  ['chest', [0, .56, .12], [0, .575, .27], .172, .15, .08], ['neck', [0, .66, .33], [0, .82, .44], .125, .115, .08],
  ['head', [-.055, .93, .53], [.055, .93, .53], .172, .172, .05], ['head', [-.05, .875, .63], [.05, .875, .63], .082, .082, .05],
  ['head', [0, .87, .675], [0, .885, .69], .052, .045, .04],
  ['t0', [0, .62, -.44], [0, .70, -.60], .07, .055, .05], ['t1', [0, .70, -.60], [0, .80, -.72], .055, .052, .02],
  ['t2', [0, .80, -.72], [0, .93, -.79], .052, .05, .02], ['t3', [0, .93, -.79], [0, 1.07, -.80], .05, .05, .02],
  ['t4', [0, 1.07, -.80], [0, 1.20, -.76], .05, .047, .02], ['t5', [0, 1.20, -.76], [0, 1.30, -.69], .047, .036, .02],
];
for (const [s, x] of [['L', 1], ['R', -1]]) PRIMS.push(
  ['fu' + s, [.095 * x, .52, .26], [.11 * x, .30, .235], .095, .062, .05], ['fl' + s, [.11 * x, .30, .235], [.11 * x, .08, .27], .06, .046, .02],
  ['fp' + s, [.11 * x, .052, .275], [.11 * x, .05, .325], .055, .056, .02],
  ['hu' + s, [.095 * x, .52, -.30], [.125 * x, .33, -.22], .125, .075, .05], ['hl' + s, [.125 * x, .32, -.22], [.12 * x, .15, -.40], .068, .045, .02],
  ['hp' + s, [.12 * x, .15, -.40], [.12 * x, .05, -.36], .044, .046, .02], ['ht' + s, [.12 * x, .052, -.36], [.12 * x, .05, -.29], .053, .055, .02],
);

function primDist(p, x, y, z) {
  const [, a, b, ra, rb] = p, bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
  const px = x - a[0], py = y - a[1], pz = z - a[2];
  const t = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)));
  return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - (ra + (rb - ra) * t);
}
function field(x, y, z) {
  let d = 9;
  for (const p of PRIMS) {
    const e = primDist(p, x, y, z), k = p[5], h = Math.max(k - Math.abs(d - e), 0) / k;
    d = Math.min(d, e) - h * h * k * .25;
  }
  return d;
}

// Surface nets over the field
function buildGeometry(boneIndex) {
  const h = .026, o = [-.28, -.03, -.93], n = [22, 55, 66];
  const N = (n[0] + 1) * (n[1] + 1) * (n[2] + 1), f = new Float32Array(N);
  const id = (i, j, k) => i + (n[0] + 1) * (j + (n[1] + 1) * k);
  for (let k = 0; k <= n[2]; k++) for (let j = 0; j <= n[1]; j++) for (let i = 0; i <= n[0]; i++)
    f[id(i, j, k)] = field(o[0] + i * h, o[1] + j * h, o[2] + k * h);
  const vid = new Int32Array(N).fill(-1), pos = [], idx = [];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) {
    const c = []; for (let q = 0; q < 8; q++) c.push(f[id(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]);
    let m = 0, x = 0, y = 0, z = 0;
    for (const [a, b] of E) if ((c[a] < 0) !== (c[b] < 0)) {
      const t = c[a] / (c[a] - c[b]);
      x += (a & 1) + t * ((b & 1) - (a & 1)); y += (a >> 1 & 1) + t * ((b >> 1 & 1) - (a >> 1 & 1)); z += (a >> 2) + t * ((b >> 2) - (a >> 2)); m++;
    }
    if (m) { vid[id(i, j, k)] = pos.length / 3; pos.push(o[0] + (i + x / m) * h, o[1] + (j + y / m) * h, o[2] + (k + z / m) * h); }
  }
  for (let k = 1; k < n[2]; k++) for (let j = 1; j < n[1]; j++) for (let i = 1; i < n[0]; i++) {
    const a = f[id(i, j, k)] < 0;
    const quad = (p, q, r, s, flip) => flip ? idx.push(p, r, q, p, s, r) : idx.push(p, q, r, p, r, s);
    if (a !== f[id(i + 1, j, k)] < 0) quad(vid[id(i, j - 1, k - 1)], vid[id(i, j, k - 1)], vid[id(i, j, k)], vid[id(i, j - 1, k)], !a);
    if (a !== f[id(i, j + 1, k)] < 0) quad(vid[id(i - 1, j, k - 1)], vid[id(i - 1, j, k)], vid[id(i, j, k)], vid[id(i, j, k - 1)], !a);
    if (a !== f[id(i, j, k + 1)] < 0) quad(vid[id(i - 1, j - 1, k)], vid[id(i, j - 1, k)], vid[id(i, j, k)], vid[id(i - 1, j, k)], !a);
  }
  const nor = [], si = [], sw = [], e = .004;
  for (let v = 0; v < pos.length; v += 3) {
    const [x, y, z] = [pos[v], pos[v + 1], pos[v + 2]];
    const g = V(field(x + e, y, z) - field(x - e, y, z), field(x, y + e, z) - field(x, y - e, z), field(x, y, z + e) - field(x, y, z - e)).normalize();
    nor.push(g.x, g.y, g.z);
    const w = {};
    for (const p of PRIMS) { const d = primDist(p, x, y, z); w[p[0]] = Math.max(w[p[0]] || 0, Math.exp(-Math.max(d, -.02) / .022)); }
    const top = Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((s, q) => s + q[1], 0);
    for (let q = 0; q < 4; q++) { si.push(boneIndex[top[q][0]]); sw.push(top[q][1] / sum); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  g.setIndex(idx);
  return g;
}

const rim = (m, color, power) => {
  m.onBeforeCompile = s => {
    s.uniforms.rimC = { value: new THREE.Color(color) };
    s.fragmentShader = 'uniform vec3 rimC;\n' + s.fragmentShader.replace('#include <opaque_fragment>',
      `float rf=pow(1.-clamp(dot(normalize(normal),normalize(vViewPosition)),0.,1.),${power.toFixed(1)});outgoingLight+=rimC*rf;\n#include <opaque_fragment>`);
  };
  return m;
};

function holo() {
  const m = rim(new THREE.MeshStandardMaterial({ color: '#0a3a44', emissive: '#0c4a50', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), '#6af5e8', 1.5), f = m.onBeforeCompile;
  m.onBeforeCompile = s => { f(s); s.fragmentShader = s.fragmentShader.replace('outgoingLight+=rimC*rf;', 'outgoingLight+=rimC*rf*1.3;outgoingLight*=.62+.38*step(.5,fract(gl_FragCoord.y*.16));'); }; m.customProgramCacheKey = () => 'holo'; return m;
}

export class Cat {
  constructor() {
    this.group = new THREE.Group();
    this.b = {}; const list = [], index = {};
    for (const [name, parent, x, y, z] of BONES) {
      const bone = new THREE.Bone(); bone.rest = V(x, y, z);
      bone.position.copy(bone.rest); if (parent) { bone.position.sub(this.b[parent].rest); this.b[parent].add(bone); }
      index[name] = list.length; list.push(bone); this.b[name] = bone; bone.home = bone.position.clone();
    }
    this.geometry = buildGeometry(index);
    this.mesh = new THREE.SkinnedMesh(this.geometry, rim(new THREE.MeshStandardMaterial({ color: '#241b38', roughness: .5 }), '#4c3a8a', 3.2));
    this.mesh.add(this.b.hips); this.group.add(this.mesh); this.group.updateMatrixWorld(true);
    this.skeleton = new THREE.Skeleton(list); this.mesh.bind(this.skeleton);
    this.mesh.castShadow = true; this.mesh.frustumCulled = false;
    this.face(); this.scarf('#ffb02e');
    this.phase = 0; this.sit = 0; this.t = 0; this.blink = 3; this.gait = 0; this.air = 0; this.turn = 0; this.look = 0;
  }
  face() {
    const h = this.b.head, dark = this.mesh.material;
    const add = (g, m, x, y, z, p = h) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); p.add(o); return o; };
    const pink = new THREE.MeshStandardMaterial({ color: '#e58fb0', roughness: .7 });
    const amber = new THREE.MeshBasicMaterial({ color: '#ffd257' }), black = new THREE.MeshBasicMaterial({ color: '#0c0716' }), white = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    this.eyes = []; this.ears = [];
    for (const x of [1, -1]) {
      const ear = new THREE.Group(); ear.position.set(.115 * x, .15, .0); ear.rotation.set(-.08, 0, -.28 * x); h.add(ear); this.ears.push(ear);
      const outer = add(new THREE.ConeGeometry(.098, .22, 20), dark, 0, .06, 0, ear); outer.scale.z = .5; outer.castShadow = true;
      const inner = add(new THREE.ConeGeometry(.064, .155, 16), pink, 0, .045, .024, ear); inner.scale.z = .5;
      const eye = new THREE.Group(); eye.position.set(.082 * x, .055, .182); eye.rotation.y = .34 * x; h.add(eye); this.eyes.push(eye);
      const ball = add(new THREE.SphereGeometry(.05, 20, 16), amber, 0, 0, 0, eye); ball.scale.set(.95, 1, .45);
      const pupil = add(new THREE.SphereGeometry(.03, 16, 12), black, 0, 0, .014, eye); pupil.scale.set(.62, 1.25, .5);
      add(new THREE.SphereGeometry(.009, 8, 8), white, .012, .018, .028, eye);
      const w = new THREE.BufferGeometry().setFromPoints([[.045, -.035, .2], [.2, -.01, .17], [.045, -.045, .2], [.205, -.05, .165], [.045, -.055, .195], [.19, -.09, .16]].map(p => V(p[0] * x, p[1], p[2])));
      h.add(new THREE.LineSegments(w, new THREE.LineBasicMaterial({ color: '#d9ccff', transparent: true, opacity: .55 })));
    }
    add(new THREE.SphereGeometry(.018, 12, 10), pink, 0, -.002, .238).scale.set(1.2, .8, .7);
  }
  scarf(color) {
    if (this.wrap) this.wrap.removeFromParent();
    const g = this.wrap = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color, roughness: .85 });
    g.position.set(0, .075, .035); g.rotation.x = .62; this.b.neck.add(g);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.128, .04, 12, 28), m); ring.rotation.x = Math.PI / 2; g.add(ring);
    this.tails = [];
    for (const [x, l] of [[.03, .26], [-.035, .2]]) {
      const p = new THREE.Group(); p.position.set(x + .1, -.02, -.09); g.add(p);
      const s = new THREE.Mesh(new THREE.BoxGeometry(.07, .018, l), m); s.position.z = -l / 2; s.castShadow = true; p.add(s); this.tails.push(p);
    }
    const bell = new THREE.Mesh(new THREE.SphereGeometry(.034, 14, 12), new THREE.MeshStandardMaterial({ color: '#ffe08a', metalness: .6, roughness: .3, emissive: '#5a3a00' }));
    bell.position.set(0, -.045, .15); g.add(bell);
  }
  // A hologram that copies every move. Used in the BalanX lab.
  twin() {
    const m = new THREE.SkinnedMesh(this.geometry, holo());
    m.bindMode = THREE.DetachedBindMode; m.bind(this.skeleton, new THREE.Matrix4()); m.bindMatrixInverse.identity();
    m.frustumCulled = false; m.matrixAutoUpdate = false; return m;
  }
  update(dt, s) { // s: speed, grounded, vy, turn, sit, scared
    this.t += dt; const b = this.b, t = this.t, mix = (a, c, r) => a + (c - a) * (1 - Math.exp(-r * dt));
    const run = Math.min(1, Math.max(0, (s.speed - 4) / 5)), mv = Math.min(1, s.speed / 3);
    this.gait = mix(this.gait, s.grounded ? mv : 0, 12); this.sit = mix(this.sit, s.sit ? 1 : 0, 6);
    this.air = mix(this.air, s.grounded ? 0 : 1, 14); this.turn = mix(this.turn, s.turn || 0, 8);
    this.phase += dt * (s.speed * (2.9 - run * 1.1)); const P = this.phase, g = this.gait, S = this.sit, A = this.air, vy = Math.max(-1, Math.min(1, (s.vy || 0) / 8));
    for (const k in b) b[k].rotation.set(0, 0, 0);
    const amp = .42 + run * .32, breathe = Math.sin(t * 2.1) * .012 * (1 - g);
    // walk is a four-beat gait, running moves toward a bound
    const off = { fuL: .25, fuR: .75, huL: 0, huR: .5 }, bound = { fuL: .55, fuR: .7, huL: 0, huR: .12 };
    for (const k in off) {
      const q = P + (off[k] + (bound[k] - off[k]) * run) * Math.PI * 2, sw = Math.cos(q) * amp * g, lift = Math.max(0, Math.sin(q)) * g, front = k[0] === 'f', c = k[2];
      if (front) {
        b[k].rotation.x = sw + lift * .35 + S * .66 - A * (.55 + vy * .5) + A * .1; b['fl' + c].rotation.x = -lift * 1.05 - A * .3 - S * .06; b['fp' + c].rotation.x = lift * 1.3 + A * .5 + S * .05;
      } else {
        b[k].rotation.x = sw - lift * .35 - S * .72 + A * (.35 + vy * .6); b['hl' + c].rotation.x = lift * .8 + S * 1.3 + A * .25; b['hp' + c].rotation.x = -lift * .7 - S * 1.15 + A * .4; b['ht' + c].rotation.x = lift * .7 + S * 1.17;
      }
    }
    b.hips.position.y = b.hips.home.y + Math.abs(Math.sin(P)) * .03 * g + Math.sin(P * (1 + run)) * .025 * run * g - S * .325; b.hips.position.z = b.hips.home.z - S * .02;
    b.hips.rotation.set(-S * .60 + Math.sin(P) * .1 * run * g - A * vy * .35, Math.sin(P) * .05 * g, Math.cos(P) * .04 * g);
    b.spine.rotation.set(Math.sin(P + .8) * .13 * run * g - S * .1 + breathe, -Math.sin(P) * .06 * g + this.turn * .16, 0);
    b.chest.rotation.set(-Math.sin(P + .8) * .12 * run * g + S * .02, this.turn * .16, 0);
    const lookY = Math.sin(t * .37) * Math.sin(t * .23) * .55 * (1 - g);
    b.neck.rotation.set(S * .42 + run * .3 * g + breathe * 2, this.turn * .2 + lookY * .4, 0);
    this.look = mix(this.look, s.meow ? 1 : 0, 14);
    b.head.rotation.set(S * .36 - run * .22 * g - this.look * .35 + Math.sin(P * 2) * .02 * g, this.turn * .2 + lookY * .6, Math.sin(t * .31) * .06 * (1 - g));
    for (let i = 0; i < 6; i++) {
      const w = Math.sin(t * (1.5 + g * 1.2) - i * .7);
      b['t' + i].rotation.set((i === 0 ? S * .95 - run * .55 * g - A * .3 : S * (i < 3 ? -.05 : .12) + Math.sin(t * .9 - i * .5) * .06 - run * .12 * g), w * (.1 + i * .015) - this.turn * .12 + S * .3, 0);
    }
    this.blink -= dt; if (this.blink < 0) this.blink = 2 + Math.random() * 4;
    const lid = Math.max(this.blink < .13 ? .9 : 0, this.look * .7); for (const e of this.eyes) e.scale.y = 1 - lid;
    this.ears.forEach((e, i) => { e.rotation.x = -.08 - run * .35 * g + (Math.sin(t * .8 + i * 2) > .985 ? .25 : 0); });
    const wind = Math.min(1, s.speed / 8 + A * .6 + (s.wind || 0));
    this.tails.forEach((p, i) => { p.rotation.set(-1.45 + wind * .95 + Math.sin(t * (4 + wind * 9) + i) * (.05 + wind * .16), .15 * (i ? -1 : 1), 0); });
  }
}
