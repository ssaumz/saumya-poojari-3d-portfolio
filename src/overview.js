import * as THREE from './three.js';
import { Builder, STREET, sky, water, lerp, smooth } from './kit.js';
import { makePlane, clouds } from './plane.js';
import { liberty, suspension, quarter, Crossing } from './us.js';
import { Flock } from './life.js';

// Where each city sits on the shared map (x, z, turn). West is −x: Mumbai, ocean, Manhattan, Hudson, Jersey City.
const AT = { mumbai: [0, 0, 0], newyork: [-345, 20, 0], jersey: [-560, -205, Math.PI] };
export const PLACES = [
  { id: 'suburbs', short: 'Suburbs', name: 'Home and early years', where: 'Mumbai suburbs', w: 'mumbai', s: 45, d: 6, stops: ['home', 'school', 'sfit', 'trado'], from: [-46, 30, 34], cap: 'Mumbai, where it starts' },
  { id: 'marine', short: 'Marine Drive', name: 'Marine Drive to Colaba', where: 'South Mumbai', w: 'mumbai', s: 231, d: 6, stops: ['cafe', 'instasecure', 'cms', 'certs', 'airport'], from: [-62, 30, 52] },
  { id: 'jerseycity', short: 'Jersey City', name: 'Jersey City', where: 'New Jersey', w: 'jersey', s: 105, d: 6, stops: ['rutgers', 'ruassist', 'radar', 'balanx', 'case', 'path'], from: [74, 34, 40] },
  { id: 'manhattan', short: 'Manhattan', name: 'Manhattan', where: 'New York', w: 'newyork', s: 140, d: 0, stops: ['twoanswers', 'skills', 'resume', 'contact'], from: [-118, 50, -34] },
];
// Opens with the sea, the sky and the cat. The light map version of each city is added as soon as it is built.
export function buildOverview() {
  const root = new THREE.Group(), sun = [.18, .085, -.98], sk = sky({ top: '#24406a', mid: '#b87478', low: '#ffac78', sun, sunC: '#ffb068', stars: .6, disc: .035, glow: .9 }), sea = water({ deep: '#1d2c38', sky: '#de9d7e', sunC: '#ffb070', sun, size: 4200, wave: .7 }); sea.position.y = -1.6; root.add(sk, sea);
  const mat = {}; for (const k in AT) { const [x, z, a] = AT[k]; mat[k] = new THREE.Matrix4().makeRotationY(a).setPosition(x, 0, z); }
  for (const p of PLACES) { const [x, z] = STREET[p.w].pos(p.s, p.d); p.at = new THREE.Vector3(x, 0, z).applyMatrix4(mat[p.w]); p.pin = p.at.clone().setY(p.w === 'newyork' ? 78 : 34); p.eye = p.at.clone().add(new THREE.Vector3(...p.from)); }
  // the route home to here
  const A = new THREE.Vector3(26, 4, -330), B = new THREE.Vector3(-560, 26, -60), curve = new THREE.CatmullRomCurve3([A, new THREE.Vector3(-20, 34, -395), new THREE.Vector3(-150, 84, -330), new THREE.Vector3(-300, 104, -190), new THREE.Vector3(-450, 74, -110), B]); const arc = new THREE.Mesh(new THREE.TubeGeometry(curve, 160, .42, 6), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { u: { value: 0 } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v;uniform float u;void main(){float d=step(.45,fract(v.x*46.));gl_FragColor=vec4(vec3(2.2,1.7,1.1)*(v.x<u?1.:.45),d*(v.x<u?.95:.4));}' })); root.add(arc);
  const plane = makePlane({}); root.add(plane); const cp = []; let q = 5; const r = () => (q = (q * 16807) % 2147483647) / 2147483647; for (let k = 0; k < 60; k++) cp.push([-520 + r() * 640, 64 + r() * 46, r() * 900, 26 + r() * 46, r()]); const cl = clouds(cp, 900); cl.u.op.value = .34; cl.u.hi.value.set('#ffd6bc'); cl.u.lo.value.set('#8f6a6e'); cl.position.z = 0; root.add(cl);
  // the corner of an old stone tower, where the cat keeps watch
  const lb = new Builder(), LW = 16; lb.as('stone', () => { const X = LW / 2, st = '#b9a68e', lt = '#d6c6ae'; lb.box(X, -14, -.1, LW, 13.2, 1.5, st); lb.box(X - .12, -.16, 0, LW + .5, .16, 2, lt); lb.box(X - .06, -.36, 0, LW + .3, .2, 1.85, st); for (let k = 0; k < 34; k++) lb.box(-.02 + k * .46, -.58, .78, .2, .22, .22, lt); lb.box(X - .04, -.82, 0, LW + .2, .24, 1.75, lt); for (let k = 0; k < 9; k++) { lb.arch(1.1 + k * 1.8, -3.4, .67, .9, 2.1, .06, '#3a2f3c'); lb.box(.2 + k * 1.8, -3.6, .7, .26, 2.8, .16, lt); } }); const ledge = lb.build(); root.add(ledge);
  // the harbour: Liberty on her island and the stone bridge to Brooklyn
  let way; const hb = new Builder(); hb.at(-192, -1.4, -50, 2.6, () => liberty(hb)); { const X = -186, Z = 118, a = -.3, ux = Math.cos(a), uz = -Math.sin(a), off = (x, z) => Math.abs((x - X) * uz - (z - Z) * ux); let sd = 11; const rr = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    quarter(hb, rr, { x0: -303, x1: -219, z0: 61, z1: 140, top: -.05, rim: 'sew', colors: ['#8f8478', '#7a7470', '#a09080', '#6f7480', '#85807c'], size: (x, z) => (off(x, z) < 14 ? 0 : 15 + rr() * 24) }); quarter(hb, rr, { x0: -477, x1: -301, z0: 104, z1: 140, top: -.07, rim: 'sw', size: () => 12 + rr() * 20 }); quarter(hb, rr, { x0: -478, x1: -392, z0: 52, z1: 104, top: -.03, rim: 'w', size: () => 10 + rr() * 16 });
    quarter(hb, rr, { x0: -153, x1: -30, z0: 112, z1: 232, top: -.05, rim: 'nswe', colors: ['#8a5a4a', '#a08672', '#7a4a42', '#6a6470'], size: (x, z) => (off(x, z) < 14 ? 0 : 7 + rr() * 9 + (rr() < .16 ? 14 : 0)) });
    hb.at(X, -1.6, Z, a, () => { way = suspension(hb, { span: 104, tower: 36, h: 12, stone: true, ground: 1.56, left: { len: 46, street: 14 }, right: { len: 56, street: 30 } }); }); } const harbor = hb.build({ cast: false }); root.add(harbor); const crossing = new Crossing(way, { n: 18, speed: 8, colors: ['#eeb01e', '#c9ccd2', '#23262c', '#8f9298', '#6a1f24'] }); root.add(crossing.group);
  const gulls = new Flock({ count: 40, center: [-275, 96, 240], range: [90, 16], size: 1.5, speed: 9, color: '#efe4dc', seed: 9 }); root.add(gulls.mesh);
  const V = (...a) => new THREE.Vector3(...a), HOME = V(-262, 112, 318), LOOK = V(-284, 24, -120);
  const tour = [[HOME, LOOK, 6], [V(-96, 40, 60), V(20, 6, -170), 9, 0], [V(-150, 74, 20), V(-330, 40, -190), 8], [V(-232, 78, 92), V(-352, 24, -130), 9, 3], [V(-507, 56, 84), V(-507, 6, -170), 9, 2], [HOME, LOOK, 8]];
  const S = { t: 0, k: 0, focus: null, look: LOOK.clone(), snap: true, cap: null }, a = V(), b = V(), c = V(), up = V(0, 1, 0), m = new THREE.Matrix4(); ledge.position.copy(HOME).add(V(-1.8, -2.62, -5.9));
  return {
    id: 'world', name: 'The whole journey', root, sky: sk, sea, state: S, places: PLACES, fog: ['#cf8e80', 260, 1500], hemi: ['#cdd0da', '#7a5a60', .95], key: ['#ffb080', 2.5, [.45, .5, .35]], env: .85, night: .62, wet: .3, exposure: 1.08, warm: '#fffaf5', shadow: 420, center: [-270, -120],
    has: {}, at: mat, add(id, city) { city.matrixAutoUpdate = false; city.matrix.copy(mat[id]); city.matrixWorldNeedsUpdate = true; root.add(city); this.has[id] = true; },
    enter() { S.t = 0; S.k = 0; S.focus = null; S.snap = true; },
    update(t, dt, cat, camera, calm, drag) {
      gulls.update(dt); crossing.update(calm ? 0 : dt); sea.u.t.value = t; cl.u.z.value = t * 1.2; const f = ((t * .021) % 1.06), u = Math.min(f, 1); curve.getPointAt(u, a); curve.getPointAt(Math.min(1, u + .004), b); plane.position.copy(a); if (u < .996) { m.lookAt(a, b, up); plane.quaternion.setFromRotationMatrix(m); } plane.visible = f < 1.02; arc.material.uniforms.u.value = u;
      const nar = innerWidth < 760 && innerHeight > innerWidth, side = Math.min(2.7, Math.tan(camera.fov * Math.PI / 360) * camera.aspect * 3.6); /* always inside the picture, whatever its shape */ cat.group.position.copy(HOME).add(V(nar ? .1 : side, -2.59, -5.8)); cat.group.rotation.set(0, Math.PI + (nar ? 0 : .12), 0); cat.group.scale.setScalar(.95); cat.update(dt, { speed: 0, grounded: true, sit: true, wind: .5 });
      S.cap = null; if (S.focus) { a.copy(S.focus.eye); b.copy(S.focus.at); b.y = 9; a.x += Math.sin(t * .12) * 4; const e = S.snap ? 1 : 1 - Math.exp(-dt * 1.35); camera.position.lerp(a, e); S.look.lerp(b, e); S.k = -1; }
      else {
        if (S.k < 0) { S.k = 0; S.t = 0; } if (!calm) S.t += dt; const n = tour.length; let i = S.k, d = tour[i][2]; if (tour[i + 1][3] !== undefined && !this.has[PLACES[tour[i + 1][3]].w]) S.t = Math.min(S.t, d * (i ? .12 : .6)); if (S.t > d) { S.t -= d; i = S.k = i + 1 >= n - 1 ? 0 : i + 1; d = tour[i][2]; } const j = i + 1, w = calm ? 0 : smooth(i ? .12 : .62, 1, S.t / d); a.copy(tour[i][0]).lerp(tour[j][0], w); b.copy(tour[i][1]).lerp(tour[j][1], w); if (i === 0) { a.y += Math.sin(w * Math.PI) * 9; if (nar) b.y = lerp(-43, b.y, w); /* upright phones look lower, to leave room for the title */ } const now = w > .6 ? j : i; if (tour[now][3] !== undefined) S.cap = PLACES[tour[now][3]]; S.idx = now; if (!i || now === n - 1) { a.x += drag.x * 3; b.x += drag.x * 30; b.y += drag.y * 14; } const e = S.snap ? 1 : 1 - Math.exp(-dt * 2.2); camera.position.lerp(a, e); S.look.lerp(b, e); }
      S.snap = false; camera.lookAt(S.look); const near = camera.position.distanceTo(HOME) < 26; ledge.visible = near; cat.group.visible = near;
    },
  };
}
