// Birds that flock. Classic Boids rules: keep apart, line up, stay together, and circle home.
import * as THREE from './three.js';
import { rng, clamp } from './kit.js';
import { U } from './materials.js';

const birdShape = () => { // a gull: tapered body and two-part wings that bend in the vertex shader
  const P = [], tri = (...v) => P.push(...v.flat()), nose = [0, 0, .42], tail = [0, .02, -.46], top = [0, .09, .04], low = [0, -.08, .06];
  for (const s of [1, -1]) {
    const side = [.09 * s, 0, .04]; tri(nose, top, side); tri(top, tail, side); tri(low, nose, side); tri(tail, low, side);
    const a = [.05 * s, .03, .16], b = [.05 * s, .03, -.12], c = [.55 * s, .05, .2], d = [.5 * s, .05, -.06], e = [1.15 * s, .03, -.08]; tri(a, c, b); tri(c, d, b); tri(c, e, d); tri(tail, [.12 * s, .02, -.62], [0, .02, -.58]);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g;
};
let shape;

export class Flock {
  // center: [x, y, z], range: [horizontal, vertical]
  constructor({ count = 30, center, range = [40, 8], size = .8, speed = 7, color = '#e9e6ee', seed = 1 }) {
    const r = rng(seed); this.home = new THREE.Vector3(...center); this.range = range; this.speed = speed; this.size = size;
    const g = (shape ||= birdShape()).clone(), phase = new Float32Array(count).map(() => r() * 6.28); g.setAttribute('phase', new THREE.InstancedBufferAttribute(phase, 1));
    const m = new THREE.MeshStandardMaterial({ color, roughness: .8, side: THREE.DoubleSide }); m.onBeforeCompile = s => { s.uniforms.uT = U.t; s.vertexShader = 'attribute float phase;uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n{float x=abs(position.x),glide=smoothstep(-.2,.5,sin(uT*.45+phase)),f=sin(uT*9.+phase)*mix(.7,.08,glide)+.12;transformed.y+=x*f+max(0.,x-.5)*f*.6;}'); };
    this.mesh = new THREE.InstancedMesh(g, m, count); this.mesh.frustumCulled = false; this.total = count;
    this.birds = Array.from({ length: count }, () => { const a = r() * 6.28; return { p: new THREE.Vector3(center[0] + (r() - .5) * range[0], center[1] + (r() - .5) * range[1], center[2] + (r() - .5) * range[0]), v: new THREE.Vector3(Math.sin(a) * speed, 0, Math.cos(a) * speed) }; });
  }
  update(dt) {
    const n = this.mesh.count, B = this.birds, [H, Y] = this.range;
    for (let i = 0; i < n; i++) {
      const { p, v } = B[i]; let k = 0; sep.set(0, 0, 0); ali.set(0, 0, 0); coh.set(0, 0, 0);
      for (let j = 0; j < n; j++) { if (i === j) continue; const q = B[j], d = p.distanceToSquared(q.p); if (d > 196) continue; k++; ali.add(q.v); coh.add(q.p); if (d < 9) sep.addScaledVector(tmp.subVectors(p, q.p), 1 / (d + .2)); }
      if (k) { v.addScaledVector(ali.divideScalar(k).sub(v), .8 * dt).addScaledVector(coh.divideScalar(k).sub(p), .22 * dt); } v.addScaledVector(sep, 9 * dt);
      tmp.subVectors(this.home, p); const out = Math.hypot(tmp.x, tmp.z); if (out > H * .5) v.addScaledVector(tmp.setY(0).normalize(), (out - H * .5) * .5 * dt); v.x += v.z * .16 * dt; v.z -= v.x * .16 * dt; v.y += clamp(this.home.y - p.y, -Y, Y) * .35 * dt; v.y *= 1 - .8 * dt;
      v.setLength(clamp(v.length(), this.speed * .8, this.speed * 1.25)); p.addScaledVector(v, dt);
      e.set(-Math.asin(clamp(v.y / v.length(), -.6, .6)), Math.atan2(v.x, v.z), 0, 'YXZ'); this.mesh.setMatrixAt(i, M.compose(p, Q.setFromEuler(e), S.setScalar(this.size)));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
const sep = new THREE.Vector3(), ali = new THREE.Vector3(), coh = new THREE.Vector3(), tmp = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), e = new THREE.Euler();
