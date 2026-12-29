import * as THREE from './three.js';
import { Builder, soften } from './kit.js';
import { tex } from './materials.js';
// A narrow-body airliner, nose toward -z, roughly 24 units long.
const wing = (span, root, tip, sweep, th, di) => { const P = [], I = [], sec = [[0, 0], [.12, .55], [.4, .7], [.75, .35], [1, 0], [.75, -.2], [.4, -.35], [.12, -.32]]; [0, 1].forEach(k => { const c = root + (tip - root) * k; for (const [u, v] of sec) P.push(span * k, v * th * c + di * k, sweep * k + u * c); }); const n = sec.length; for (let i = 0; i < n; i++) { const j = (i + 1) % n; I.push(i, j, n + i, j, n + j, n + i); } for (let i = 1; i < n - 1; i++) I.push(n, n + i, n + i + 1); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return soften(g, 50); };
const HULL = [[0, -12], [.35, -11.9], [.75, -11.5], [1.15, -10.8], [1.42, -9.8], [1.5, -8.4], [1.5, 5], [1.42, 7], [1.15, 9], [.75, 10.9], [.3, 12.2], [.0, 12.5]]; // radius, distance along the fuselage
let G; const geos = () => G || (G = {
  body: soften(new THREE.LatheGeometry(HULL.map(p => new THREE.Vector2(...p)), 32).rotateX(Math.PI / 2), 60),
  belly: soften(new THREE.LatheGeometry(HULL.map(([r, z]) => new THREE.Vector2(r * 1.004, z)), 14, -.95, 1.9).rotateX(Math.PI / 2), 60),
  wing: wing(10.5, 3.9, 1.1, 5.2, .15, 1.1), tail: wing(4.2, 2.3, .9, 2.4, .12, .35), fin: wing(4.4, 3.1, 1.2, 3.2, .1, 0), eng: soften(new THREE.LatheGeometry([[.45, -1.5], [.66, -1.45], [.74, -1.1], [.76, -.2], [.62, 1], [.45, 1.6], [.4, 1.5]].map(p => new THREE.Vector2(...p)), 24).rotateX(Math.PI / 2), 60), disc: new THREE.CircleGeometry(1, 24) });
export function airliner(b, o = {}) {
  const g = geos(), W = '#f3f1f6', V = o.color || '#1f6f78';
  b.as('paint', () => {
    b.geo(g.body, 0, 0, 0, 1, 1, 1, W, { flat: true }); b.geo(g.fin, 0, 1.1, 8.1, 1, 1, 1, V, { rz: Math.PI / 2, flat: true });
    for (const x of [1, -1]) { b.geo(g.wing, x * 1.1, -.65, -3.2, x, 1, 1, '#d9d8e2', { flat: true }); b.geo(g.tail, x * .5, .5, 9.1, x, 1, 1, '#e4e2ec', { flat: true }); b.geo(g.eng, x * 4.3, -1.3, -2.2, 1, 1, 1, V, { flat: true }); b.geo(g.disc, x * 4.3, -1.3, -3.45, .5, .5, 1, '#1a1a22', { ry: Math.PI, flat: true, mat: 'metal' }); b.box(x * 11.6, .42, 3, .07, 1.2, .9, V, { rx: .3, flat: true }); }
    b.geo(g.belly, 0, 0, 0, 1, 1, 1, '#b9bccb', { flat: true });
  });
  b.at(0, 0, 0, 0, () => { for (const x of [1, -1]) { for (let i = 0; i < 26; i++) b.box(x * 1.5, .2, -7.8 + i * .55, .03, .3, .2, o.lit === false ? '#1a2230' : '#ffe0a0', { flat: true, kind: o.lit === false ? undefined : 'glow', mat: 'glass' }); b.halo(x * 11.6, .5, 2.8, 1.8, x > 0 ? '#ff3a3a' : '#5aff9a'); } b.box(0, -.06, -1.2, 3.035, .12, 14, V, { flat: true, mat: 'paint' }); });
  for (const x of [-.42, 0, .42]) b.box(x, .55, -10.55 + Math.abs(x) * .35, .4, .3, .5, '#0d131c', { rx: .75, ry: -x * .7, flat: true, mat: 'glass' }); b.halo(0, 5.8, 11, 2.4, '#ffffff');
  if (o.gear) for (const [x, z] of [[-1.3, 1.6], [1.3, 1.6], [0, -8.6]]) { b.bar([x, -.8, z], [x, -2.4, z], .1, '#9a9aa6', { mat: 'metal' }); for (const q of [-.2, .2]) b.cyl(x + q, -2.8, z, .4, .2, '#141418', { rz: Math.PI / 2, mat: 'dark' }); }
}
// The left wing and engine alone, as seen from a cabin window
export function wingOnly(b) { const g = geos(); b.geo(g.wing, -1.1, -.65, -3.2, -1, 1, 1, '#d9d8e2', { flat: true }); b.geo(g.eng, -4.3, -1.3, -2.2, 1, 1, 1, '#1f6f78', { flat: true }); b.box(-11.6, .42, 3, .07, 1.2, .9, '#1f6f78', { rx: .3, flat: true }); b.halo(-11.6, .5, 2.8, 1.8, '#5aff9a'); }

export function makePlane(o) { const b = new Builder(); airliner(b, o); return b.build(); }
// Soft, sun-lit cloud banks: billboards that recycle as the plane moves
export function clouds(list, L) {
  const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); g.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(p => p.slice(0, 4))), 4)); g.setAttribute('rnd', new THREE.InstancedBufferAttribute(new Float32Array(list.map(p => p[4])), 1)); g.instanceCount = list.length;
  const u = { m: { value: tex.cloud }, z: { value: 0 }, L: { value: L }, hi: { value: new THREE.Color('#ffe2c8') }, lo: { value: new THREE.Color('#b0765e') }, op: { value: .8 }, sun: { value: new THREE.Vector3(-.35, .1, -.9) } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u, vertexShader: 'attribute vec4 at;attribute float rnd;uniform float z,L;varying vec2 vUv;varying float a;varying vec3 vp;varying float r;void main(){vUv=uv;if(rnd>.5)vUv.x=1.-vUv.x;r=rnd;vec3 c=at.xyz;c.z=mod(c.z+z,L)-L+26.;vec4 v=viewMatrix*vec4(c,1.);v.xy+=position.xy*vec2(1.7,1.)*at.w;vp=(inverse(viewMatrix)*v).xyz;gl_Position=projectionMatrix*v;a=smoothstep(2.,16.,-v.z)*smoothstep(-L+26.,-L+70.,c.z);}',
    fragmentShader: 'uniform sampler2D m;uniform vec3 hi,lo,sun;uniform float op;varying vec2 vUv;varying float a;varying vec3 vp;varying float r;void main(){vec4 t=texture2D(m,vUv);float s=max(0.,dot(normalize(vp-cameraPosition),normalize(sun)));float k=clamp(t.r*1.5-.62+(vUv.y-.4)*.7,0.,1.);vec3 c=mix(lo,hi,k)+hi*pow(s,8.)*(1.-t.a*.6)*.8;gl_FragColor=vec4(c,t.a*a*op);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); m.frustumCulled = false; m.renderOrder = 3; m.u = u; return m;
}
