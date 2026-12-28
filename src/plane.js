import * as THREE from './three.js';
import { soften } from './kit.js';
// A narrow-body airliner, nose toward -z, roughly 24 units long.
const wing = (span, root, tip, sweep, th, di) => { const P = [], I = [], sec = [[0, 0], [.12, .55], [.4, .7], [.75, .35], [1, 0], [.75, -.2], [.4, -.35], [.12, -.32]]; [0, 1].forEach(k => { const c = root + (tip - root) * k; for (const [u, v] of sec) P.push(span * k, v * th * c + di * k, sweep * k + u * c); }); const n = sec.length; for (let i = 0; i < n; i++) { const j = (i + 1) % n; I.push(i, j, n + i, j, n + j, n + i); } for (let i = 1; i < n - 1; i++) I.push(n, n + i, n + i + 1); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return soften(g, 50); };
let G; const geos = () => G || (G = {
  body: soften(new THREE.LatheGeometry([[0, -12], [.35, -11.9], [.75, -11.5], [1.15, -10.8], [1.42, -9.8], [1.5, -8.4], [1.5, 5], [1.42, 7], [1.15, 9], [.75, 10.9], [.3, 12.2], [.0, 12.5]].map(p => new THREE.Vector2(...p)), 32).rotateX(Math.PI / 2), 60),
  wing: wing(10.5, 3.9, 1.1, 5.2, .15, 1.1), tail: wing(4.2, 2.3, .9, 2.4, .12, .35), fin: wing(4.4, 3.1, 1.2, 3.2, .1, 0), eng: soften(new THREE.LatheGeometry([[.45, -1.5], [.66, -1.45], [.74, -1.1], [.76, -.2], [.62, 1], [.45, 1.6], [.4, 1.5]].map(p => new THREE.Vector2(...p)), 24).rotateX(Math.PI / 2), 60), disc: new THREE.CircleGeometry(1, 24) });
export function airliner(b, o = {}) {
  const g = geos(), W = '#f3f1f6', V = o.color || '#6a3fae';
  b.as('paint', () => {
    b.geo(g.body, 0, 0, 0, 1, 1, 1, W, { flat: true }); b.geo(g.fin, 0, 1.1, 8.1, 1, 1, 1, V, { rz: Math.PI / 2, flat: true });
    for (const x of [1, -1]) { b.geo(g.wing, x * 1.1, -.65, -3.2, x, 1, 1, '#d9d8e2', { flat: true }); b.geo(g.tail, x * .5, .5, 9.1, x, 1, 1, '#e4e2ec', { flat: true }); b.geo(g.eng, x * 4.3, -1.3, -2.2, 1, 1, 1, V, { flat: true }); b.geo(g.disc, x * 4.3, -1.3, -3.45, .5, .5, 1, '#1a1a22', { ry: Math.PI, flat: true, mat: 'metal' }); b.box(x * 11.6, .42, 3, .07, 1.2, .9, V, { rx: .3, flat: true }); }
    b.geo(g.body, 0, -.09, 0, .992, .985, .985, '#b9bccb', { flat: true });
  });
  b.at(0, 0, 0, 0, () => { for (const x of [1, -1]) { for (let i = 0; i < 26; i++) b.box(x * 1.5, .2, -7.8 + i * .55, .03, .3, .2, o.lit === false ? '#1a2230' : '#ffe0a0', { flat: true, kind: o.lit === false ? undefined : 'glow', mat: 'glass' }); b.halo(x * 11.6, .5, 2.8, 1.8, x > 0 ? '#ff3a3a' : '#5aff9a'); } b.box(0, -.06, -1.2, 3.035, .12, 14, V, { flat: true, mat: 'paint' }); });
  for (const x of [-.42, 0, .42]) b.box(x, .55, -10.55 + Math.abs(x) * .35, .4, .3, .5, '#0d131c', { rx: .75, ry: -x * .7, flat: true, mat: 'glass' }); b.halo(0, 5.8, 11, 2.4, '#ffffff');
  if (o.gear) for (const [x, z] of [[-1.3, 1.6], [1.3, 1.6], [0, -8.6]]) { b.bar([x, -.8, z], [x, -2.4, z], .1, '#9a9aa6', { mat: 'metal' }); for (const q of [-.2, .2]) b.cyl(x + q, -2.8, z, .4, .2, '#141418', { rz: Math.PI / 2, mat: 'dark' }); }
}
