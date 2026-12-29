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
let shape; const phone = matchMedia('(pointer:coarse)').matches;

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

// Dry leaves and scraps that skitter along the pavement when a gust comes, and now and then lift off. One draw call: the shader
// keeps a small patch of them around the visitor. colors: what lies about in this city. gust: how strong the wind is
export function litter({ count = 34, colors, wind = [1, .3], gust = 1, size = .075 }) {
  const n = phone ? Math.round(count * .6) : count, r = rng(12), g = new THREE.InstancedBufferGeometry(), P = [], I = [], C = [], S = [], col = new THREE.Color();
  for (let j = 0; j <= 4; j++) for (let i = 0; i <= 2; i++) { const v = j / 4, u = i - 1, w = Math.sin(Math.PI * Math.min(1, v * .94 + .04)) * .42; P.push(u * w, .16 * u * u + .22 * (v - .5) ** 2, v - .5); if (i && j) { const a = j * 3 + i; I.push(a - 4, a - 3, a, a - 4, a, a - 1); } }
  for (let i = 0; i < n; i++) { col.set(colors[i % colors.length]); C.push(col.r, col.g, col.b); S.push(r(), r(), r(), r()); } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); g.setAttribute('tone', new THREE.InstancedBufferAttribute(new Float32Array(C), 3)); g.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(S), 4)); g.instanceCount = n;
  const u = { uT: U.t, uC: { value: new THREE.Vector3() }, uW: { value: new THREE.Vector3(wind[0], wind[1], gust) } }, m = new THREE.MeshStandardMaterial({ roughness: .9, side: THREE.DoubleSide });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = 'attribute vec3 tone;attribute vec4 seed;uniform float uT;uniform vec3 uC,uW;varying vec3 vTone;\n' + s.vertexShader.replace('#include <beginnormal_vertex>', `
      const float L=30.;float gu=uT*.21+seed.x*1.2,puff=max(0.,sin(gu*2.1)+.45*sin(gu*5.3+1.))*uW.z,trip=uT*.10*uW.z-.10*uW.z*cos(gu*2.1)/.44+seed.w*9.;
      vec2 base=seed.xy*L+uW.xy*trip*3.2+vec2(sin(trip*3.+seed.z*6.),cos(trip*2.3+seed.w*6.))*.7;vec2 q=mod(base-uC.xz,L)-L*.5;float hop=pow(abs(sin(trip*4.+seed.z*9.)),3.)*(.12+.9*step(.86,seed.z))*min(1.,puff*1.4);
      float a=trip*(6.+seed.z*5.),b=seed.w*6.283+trip*2.;mat3 rx=mat3(1.,0.,0.,0.,cos(a),sin(a),0.,-sin(a),cos(a)),ry=mat3(cos(b),0.,-sin(b),0.,1.,0.,sin(b),0.,cos(b)),lm=ry*(puff>.02?rx:mat3(1.));vTone=tone*(.7+.5*seed.x);vec3 objectNormal=lm*normal;`)
      .replace('#include <begin_vertex>', `float k=${size.toFixed(3)}*(.7+.7*seed.w)*smoothstep(L*.5,L*.38,length(q));vec3 transformed=lm*position*k+vec3(uC.x+q.x,uC.y+.018+hop,uC.z+q.y);`);
    s.fragmentShader = 'varying vec3 vTone;\n' + s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb*=vTone;'); };
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.tick = (x, y, z) => u.uC.value.set(x, y, z); return mesh;
}
// Dust hanging in low sunlight: it only shows when looking toward the sun
export function motes({ count = 150, color = '#ffd49a', strength = .5 }) {
  const n = phone ? Math.round(count * .5) : count, g = new THREE.BufferGeometry(), p = new Float32Array(n * 3).map(() => Math.random()); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const u = { t: U.t, sun: U.sun, c: { value: new THREE.Vector3() }, tone: { value: new THREE.Color(color).multiplyScalar(strength) } };
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u, vertexShader: 'uniform float t;uniform vec3 c,sun;varying float a;void main(){vec3 L=vec3(18.,5.,18.),p=position*L;p+=vec3(t*.16+sin(t*.31+position.y*40.)*.5,sin(t*.23+position.x*50.)*.35,t*.05+cos(t*.27+position.z*30.)*.5);p=mod(p-c,L)+c-vec3(9.,.6,9.);vec3 d=p-cameraPosition;float l=length(d);a=pow(max(0.,dot(d/l,sun)),3.)*smoothstep(.6,1.8,l)*smoothstep(9.,5.,l)*(.5+.5*sin(t*1.3+position.x*90.));gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);gl_PointSize=clamp(11./l,1.5,7.);}', fragmentShader: 'uniform vec3 tone;varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(tone,smoothstep(.5,.05,d)*a);}' }));
  m.frustumCulled = false; m.renderOrder = 4; m.tick = (x, y, z) => u.c.value.set(x, y, z); return m;
}
