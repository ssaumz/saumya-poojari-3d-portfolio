import * as THREE from './three.js';
import { Builder, rng, sky, water, lerp, clamp, smooth } from './kit.js';
import { airliner } from './plane.js';
import { tex, U } from './materials.js';
import { SKILLS } from './data.js';

export function makePlane(o) { const b = new Builder(); airliner(b, o); return b.build(); }

// Soft, sun-lit cloud banks: billboards that recycle as the plane moves
export function clouds(list, L) {
  const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); g.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(p => p.slice(0, 4))), 4)); g.setAttribute('rnd', new THREE.InstancedBufferAttribute(new Float32Array(list.map(p => p[4])), 1)); g.instanceCount = list.length;
  const u = { m: { value: tex.cloud }, z: { value: 0 }, L: { value: L }, hi: { value: new THREE.Color('#ffe2c8') }, lo: { value: new THREE.Color('#b0688a') }, op: { value: .8 }, sun: { value: new THREE.Vector3(-.35, .1, -.9) } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u, vertexShader: 'attribute vec4 at;attribute float rnd;uniform float z,L;varying vec2 vUv;varying float a;varying vec3 vp;varying float r;void main(){vUv=uv;if(rnd>.5)vUv.x=1.-vUv.x;r=rnd;vec3 c=at.xyz;c.z=mod(c.z+z,L)-L+26.;vec4 v=viewMatrix*vec4(c,1.);v.xy+=position.xy*vec2(1.7,1.)*at.w;vp=(inverse(viewMatrix)*v).xyz;gl_Position=projectionMatrix*v;a=smoothstep(2.,16.,-v.z)*smoothstep(-L+26.,-L+70.,c.z);}',
    fragmentShader: 'uniform sampler2D m;uniform vec3 hi,lo,sun;uniform float op;varying vec2 vUv;varying float a;varying vec3 vp;varying float r;void main(){vec4 t=texture2D(m,vUv);float s=max(0.,dot(normalize(vp-cameraPosition),normalize(sun)));float k=clamp(t.r*1.5-.62+(vUv.y-.4)*.7,0.,1.);vec3 c=mix(lo,hi,k)+hi*pow(s,8.)*(1.-t.a*.6)*.8;gl_FragColor=vec4(c,t.a*a*op);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); m.frustumCulled = false; m.renderOrder = 3; m.u = u; return m;
}

// The crossing: steer the plane, catch a kite for every skill.
export function buildFlight() {
  const root = new THREE.Group(), r = rng(3), list = SKILLS.flatMap(([g, a], gi) => a.map(n => ({ n, gi }))), GAP = 19, SPEED = 11.5;
  const sun = [-.35, .1, -.9], sk = sky({ top: '#3f3a80', mid: '#d0788c', low: '#ffb473', sun, sunC: '#ffb25e', stars: .3, disc: .05, glow: 1 }); root.add(sk); const sea = water({ deep: '#2a3050', sky: '#f2a878', sunC: '#ffb060', sun, wave: .6, size: 3600 }); sea.position.y = -62; root.add(sea);
  const plane = new THREE.Group(), jet = makePlane({}); jet.scale.setScalar(.34); plane.add(jet); root.add(plane);
  const P = []; for (let c = 0; c < 46; c++) { const x = (r() - .5) * 190, z = -r() * 260, y = -16 - r() * 9 - Math.abs(x) * .03, s = 9 + r() * 12; for (let k = 0; k < 5; k++) P.push([x + (r() - .5) * s * 1.7, y + (r() - .3) * s * .3, z + (r() - .5) * s, s * (.7 + r() * .6), r()]); } for (let k = 0; k < 40; k++) { const q = k % 2 ? 1 : -1; P.push([q * (22 + r() * 44), -3 + r() * 20, -r() * 260, 7 + r() * 13, r()]); } const cl = clouds(P, 260); root.add(cl);
  const cols = [['#e8a01e', '#c83a6a'], ['#3ac0b0', '#6a3fae'], ['#e0603a', '#f3e6d2']], tri = (a, b, c) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); return g; };
  const kites = list.map((o, i) => {
    const b = new Builder(), [c1, c2] = cols[o.gi], t = [0, 1.15, 0], l = [-.95, .1, 0], q = [.95, .1, 0], d = [0, -1.2, 0], m = [0, .1, .12]; b.kind = 'glow';
    b.geo(tri(t, l, m), 0, 0, 0, 1, 1, 1, c1); b.geo(tri(t, m, q), 0, 0, 0, 1, 1, 1, c2); b.geo(tri(l, d, m), 0, 0, 0, 1, 1, 1, c2); b.geo(tri(m, d, q), 0, 0, 0, 1, 1, 1, c1); b.bar([0, 1.15, .02], [0, -1.2, .02], .02, '#5a3a20'); b.bar([-.95, .1, .02], [.95, .1, .02], .02, '#5a3a20'); for (let k = 0; k < 9; k++) b.box(Math.sin(k * .9) * .16, -1.4 - k * .2, .02, .2, .09, .015, k % 2 ? c1 : c2, { rz: k }); b.halo(0, 0, 0, 3.4, c1);
    b.sign(o.n, 0, 1.35, 0, Math.max(1.7, o.n.length * .27), .62, { bg: '#1d1233', color: '#fff', lit: 1.2 });
    const g = b.build({ glow: 1.05 }); g.position.set(Math.sin(i * .8) * 4.6, Math.sin(i * .55 + 1) * 2.1, -34 - i * GAP); g.home = g.position.clone(); g.o = o; root.add(g); return g;
  });
  const len = 34 + (list.length - 1) * GAP + 16, A = { top: '#3f3a80', mid: '#d0788c', low: '#ffb473', sun: '#ffb25e', hi: '#ffdfc0', lo: '#b0688a', sea: '#f2a878' }, B = { top: '#0e1338', mid: '#2c2c62', low: '#7a5a88', sun: '#e6e0ff', hi: '#a9aedc', lo: '#2a2850', sea: '#7a5a88' }, c1 = new THREE.Color(), c2 = new THREE.Color(), T = new THREE.Vector3(), mixc = (o, k, u) => o.copy(c1.set(A[k])).lerp(c2.set(B[k]), u);
  const st = { x: 0, y: 0, vx: 0, vy: 0, z: 0, got: [] };
  return {
    id: 'flight', root, sky: sk, sea, fog: ['#c98ab0', 70, 300], hemi: ['#ffd9e6', '#8a5a78', 1.1], key: ['#ffc090', 3, [-.4, .7, .5]], env: .9, night: .5, exposure: 1.02, plane, st, len, kites,
    reset() { Object.assign(st, { x: 0, y: -5, vx: 0, vy: 0, z: 0, got: [] }); for (const k of kites) { k.position.copy(k.home); k.scale.setScalar(1); k.visible = true; k.t = undefined; } },
    update(t, dt, cat, input, camera, onGet, fogC, hemi, key) {
      st.z += SPEED * dt; const u = clamp(st.z / len, 0, 1), n = smooth(.25, .85, u); sea.u.t.value = t;
      st.vx = lerp(st.vx, input.x * 8.5, 1 - Math.exp(-dt * 5)); st.vy = lerp(st.vy, input.y * 6 + (st.y < -3.2 ? 4 : 0), 1 - Math.exp(-dt * 5)); st.x = clamp(st.x + st.vx * dt, -7, 7); st.y = clamp(st.y + st.vy * dt, -6, 3.8);
      plane.position.set(st.x, st.y + Math.sin(t * 1.3) * .12, 0); plane.rotation.set(st.vy * .045, -st.vx * .03, -st.vx * .07);
      cat.group.position.set(0, .5, -1.1).applyEuler(plane.rotation).add(plane.position); cat.group.rotation.set(plane.rotation.x, Math.PI + plane.rotation.y, -plane.rotation.z, 'YXZ'); cat.group.scale.setScalar(.8); cat.update(dt, { speed: 0, grounded: true, sit: true, wind: .9, turn: -st.vx * .06 });
      cl.u.z.value = st.z * 1.6; mixc(cl.u.hi.value, 'hi', n); mixc(cl.u.lo.value, 'lo', n); mixc(sea.u.b.value, 'sea', n);
      for (const k of kites) {
        if (k.t !== undefined) { k.t += dt; k.position.lerp(plane.position, 1 - Math.exp(-dt * 9)); k.scale.setScalar(Math.max(.001, 1 - k.t * 1.8)); k.rotation.z += dt * 9; k.visible = k.t < .55; continue; }
        const z = k.home.z + st.z; k.position.set(k.home.x + Math.sin(t + k.home.z) * .25, k.home.y + Math.sin(t * 1.4 + k.home.z) * .2, z); k.rotation.z = Math.sin(t * 1.2 + k.home.z) * .1; k.visible = z > -130 && z < 9;
        if (z > -2.6 && z < 1.2 && Math.hypot(k.position.x - st.x, k.position.y - st.y - .4) < 2.9) { k.t = 0; st.got.push(k.o.n); onGet(k.o, st.got.length); }
      }
      camera.position.lerp(T.set(st.x * .62, st.y * .55 + 2.9, innerWidth < 760 ? 13.5 : 9.4), 1 - Math.exp(-dt * 5)); camera.lookAt(st.x * .75, st.y * .7 + .4, -8);
      const s = sk.u; mixc(s.top.value, 'top', n); mixc(s.mid.value, 'mid', n); mixc(s.low.value, 'low', n); mixc(s.sunC.value, 'sun', n); s.stars.value = .3 + n * .7; s.sun.value.set(lerp(-.35, -.5, n), lerp(.1, .34, n) - .16 * Math.sin(n * Math.PI), -.85).normalize(); s.moon.value = n > .5 ? 1 : 0; s.glow.value = lerp(1, .4, n); cl.u.sun.value.copy(s.sun.value);
      fogC.set('#d98fa8').lerp(c2.set('#4a4280'), n); hemi.color.set('#ffd9e6').lerp(c2.set('#9aa4e0'), n); key.color.set('#ffc090').lerp(c2.set('#c4ccff'), n); key.intensity = lerp(3, 1.7, n);
      return u;
    },
  };
}

// Under the Hudson, from the front window of a PATH train
export function buildTunnel() {
  const root = new THREE.Group(), SEG = 14, segs = [], cy = new THREE.CylinderGeometry(1, 1, 1, 28, 1, true);
  for (let i = 0; i < 9; i++) { const b = new Builder(); b.geo(cy, 0, 2, 0, 3.6, SEG + .1, 3.6, '#6a6660', { rx: Math.PI / 2, mat: 'concrete', flat: true }); for (let k = 0; k < 7; k++) b.ring(0, 2, -SEG / 2 + k * 2, 3.5, .12, '#4a4642', { mat: 'metal' }); b.box(0, -1.4, 0, 5, .4, SEG, '#4a4640', { mat: 'cobble' }); b.as('metal', () => { for (const x of [-.85, .85]) b.box(x, -.95, 0, .1, .16, SEG, '#a8a8ac', { mat: 'chrome' }); for (let k = 0; k < 14; k++) b.box(0, -1.02, -SEG / 2 + k, 2.6, .1, .3, '#3a3028', { mat: 'wood' }); b.box(1.5, -.85, 0, .14, .14, SEG, '#8a6a4a'); for (const [x, y] of [[-3.05, 3.2], [-3.2, 2.8], [3.1, 3]]) b.geo(cy, x, y, 0, .07, SEG, .07, '#2c2a28', { rx: Math.PI / 2 }); }); b.box(3, .4, 0, .9, .12, SEG, '#5a5650', { mat: 'concrete' }); b.box(-3.1, 3.7, 0, .12, .16, 1.5, '#fff0d0', { kind: 'glow' }); b.halo(-2.9, 3.7, 0, 4, '#ffd8a0'); if (i % 3 === 1) { b.ball(2.9, 2.4, 2, .11, '#3aff8a', { kind: 'glow', n: 8 }); b.halo(2.8, 2.4, 2, 2.2, '#2aff7a'); } const g = b.build({ cast: false }); segs.push(g); root.add(g); }
  const c = new Builder(); c.mat = 'smooth'; const W = '#c9ccd2'; c.box(0, -1, 2.4, 6, 1.75, .16, W, { mat: 'metal' }); c.box(0, 3.1, 2.4, 6, 1.4, .16, W, { mat: 'metal' }); for (const x of [-2.55, 2.55]) c.box(x, .7, 2.4, 1.3, 2.5, .16, W, { mat: 'metal' }); c.box(0, .72, 2.62, 3.9, .08, .7, '#2a2c32'); for (const x of [-1.93, 1.93]) c.box(x, .75, 2.5, .07, 2.4, .1, '#1a1b20'); c.box(0, 3.06, 2.5, 3.9, .08, .1, '#1a1b20'); for (const x of [-2.7, 2.7]) { c.box(x, -1, 5.5, .5, 1.3, 6, '#1f5aa8', { mat: 'cloth' }); c.bar([x * .72, -1, 3.4], [x * .72, 4, 3.4], .035, '#dfe2e8', { mat: 'chrome' }); } c.box(0, 3.9, 5, 6, .1, 6, '#e9ebee'); for (const x of [-1.6, 1.6]) c.box(x, 3.84, 5, .25, .05, 5.6, '#fff4e0', { kind: 'glow' }); c.sign(['World Trade Center', 'next stop'], 0, 3.2, 2.5, 3.2, .62, { bg: '#0b0f16', colors: ['#ffb52e', '#fff'], scale: [.85, .5], lit: 1.6 }); const cab = c.build({ cast: false }); root.add(cab);
  const sk = sky({ top: '#0a0a10', mid: '#0a0a10', low: '#14121a', sun: [0, 1, 0], sunC: '#000', stars: 0, disc: .001, glow: 0 }); root.add(sk); const glow = new Builder(); glow.box(0, 1.9, 0, 5.6, 4.4, .1, '#ffeeda', { kind: 'glow' }); glow.halo(0, 2, .5, 26, '#ffdcb0'); const end = glow.build(); root.add(end);
  return { id: 'tunnel', root, sky: sk, fog: ['#0d0b10', 14, 96], hemi: ['#aab4d8', '#6a5a4a', 1.5], key: ['#ffe8d0', .5, [0, 1, .4]], env: .35, night: .8, exposure: 1.25, z: 0, len: 210, reset() { this.z = 0; },
    update(t, dt, cat, camera) { const u = clamp(this.z / this.len, 0, 1), v = 27 * smooth(0, .12, u + .03) * (1 - .55 * smooth(.85, 1, u)) + 3; this.z += v * dt; segs.forEach((g, i) => { g.position.z = ((i * SEG + this.z) % (9 * SEG)) - 8 * SEG + 12; }); end.position.z = -(this.len - this.z) - 7; const sw = Math.sin(t * 5.1) * .012 + Math.sin(t * 11.3) * .006; cab.rotation.z = sw; cat.group.position.set(.25, .8, 2.75); cat.group.rotation.set(0, Math.PI, sw); cat.group.scale.setScalar(.95); cat.update(dt, { speed: 0, grounded: true, sit: true, turn: Math.sin(t * .5) * .4 }); camera.position.set(-.45 + sw * 3, 2.15 + Math.sin(t * 9) * .008, innerWidth < 760 ? 8.2 : 6.7); camera.lookAt(0, 1.75, -4); return u; } };
}
