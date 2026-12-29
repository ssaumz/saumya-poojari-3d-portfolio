// The other animals on the street: pigeons in Mumbai, gulls on the Jersey City waterfront, a few rats in Manhattan.
// Each kind is one instanced mesh. Wings, heads, legs and tails move in the vertex shader; the behaviour is worked out here.
import * as THREE from './three.js';
import { rng, clamp, lerp } from './kit.js';

const { sin, cos, max, min, abs, hypot, atan2, PI, exp } = Math, near = a => atan2(sin(a), cos(a));
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P3 = new THREE.Vector3(), S3 = new THREE.Vector3();

// Collects shapes with a colour and a part number, so the shader knows what to bend
function shaper() {
  const pos = [], nor = [], col = [], part = [], idx = [], c = new THREE.Color();
  return {
    egg(x, y, z, rx, ry, rz, color, p, { n = 9, taper = 0, rotX = 0 } = {}) { const g = new THREE.SphereGeometry(1, n, Math.ceil(n * .75)), a = g.attributes.position, m = g.attributes.normal, base = pos.length / 3; c.set(color); for (let i = 0; i < a.count; i++) { const k = 1 - taper * (a.getZ(i) * .5 + .5), X = a.getX(i) * rx * k, Y0 = a.getY(i) * ry * k, Z0 = a.getZ(i) * rz; pos.push(x + X, y + Y0 * cos(rotX) - Z0 * sin(rotX), z + Y0 * sin(rotX) + Z0 * cos(rotX)); nor.push(m.getX(i), m.getY(i), m.getZ(i)); col.push(c.r, c.g, c.b); part.push(p); } for (const i of g.index.array) idx.push(base + i); },
    // a strip of quads: rows of [left point, right point], all sharing one normal
    strip(rows, colors, p, n = [0, 1, 0]) { const base = pos.length / 3; rows.forEach((r, i) => { c.set(colors[min(i, colors.length - 1)]); for (const v of r) { pos.push(...v); nor.push(...n); col.push(c.r, c.g, c.b); part.push(p); } if (i) { const b = base + i * 2; idx.push(b - 2, b - 1, b, b - 1, b + 1, b); } }); },
    done() { const g = new THREE.BufferGeometry(), F = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); F('position', pos, 3); F('normal', nor, 3); F('color', col, 3); F('part', part, 1); g.setIndex(idx); return g; },
  };
}
function creature(geometry, count, code, key) {
  const pose = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4); pose.setUsage(THREE.DynamicDrawUsage); geometry.setAttribute('pose', pose);
  const vertex = 'attribute float part;attribute vec4 pose;\n', move = `#include <begin_vertex>\n{vec3 p=transformed;${code}transformed=p;}`, m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78, side: THREE.DoubleSide }), d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  for (const q of [m, d]) { q.onBeforeCompile = s => { s.vertexShader = vertex + s.vertexShader.replace('#include <begin_vertex>', move); }; q.customProgramCacheKey = () => key + q.type; }
  const mesh = new THREE.InstancedMesh(geometry, m, max(1, count)); mesh.customDepthMaterial = d; mesh.castShadow = true; mesh.frustumCulled = false; mesh.visible = count > 0; return { mesh, pose };
}

// ── birds that live on the pavement ──
const COAT = {
  pigeon: { body: '#8f949c', back: '#a3a8af', chest: '#6d7278', neck: '#3f6a5e', head: '#4d5862', beak: '#3b3734', wing: ['#a9aeb5', '#9aa0a8', '#3c4046', '#8b9098', '#2f3238'], tail: '#3e4249', leg: '#b0584a', eye: '#d8702a', long: .026, size: .72, n: 10 },
  gull: { body: '#f1f1ee', back: '#c4cacf', chest: '#f4f4f1', neck: '#f4f4f1', head: '#f4f4f1', beak: '#e0a52a', wing: ['#8d979f', '#868f98', '#7d8790', '#5e676f', '#1d2023'], tail: '#eeeeea', leg: '#d8987a', eye: '#1a1816', long: .042, size: 1.02, n: 5 },
};
function birdShape(c) { // part 1: neck and head, 2: right wing, 3: left wing, 4 and 5: legs, 6: tail, 0: the rest
  const g = shaper(); g.egg(0, .205, -.02, .088, .095, .175, c.body, 0, { taper: -.12, rotX: -.2, n: 14 }); g.egg(0, .185, .07, .078, .082, .095, c.chest, 0); g.egg(0, .235, .1, .064, .085, .07, c.neck, 1, { rotX: .5, n: 11 }); g.egg(0, .285, .138, .046, .07, .048, c.neck, 1, { rotX: .3, n: 11 }); g.egg(0, .338, .16, .037, .037, .046, c.head, 1, { n: 11 }); g.egg(0, .328, .212, .009, .01, c.long, c.beak, 1, { n: 6 }); for (const x of [-1, 1]) g.egg(x * .0335, .344, .176, .005, .0065, .0065, c.eye, 1, { n: 6 });
  for (const q of [1, -1]) { const y = .25; g.strip([[[q * .05, y, .1], [q * .05, y, -.13]], [[q * .16, y, .13], [q * .16, y, -.14]], [[q * .28, y, .12], [q * .28, y, -.13]], [[q * .40, y, .07], [q * .40, y, -.14]], [[q * .54, y, -.06], [q * .5, y, -.17]]], c.wing, q > 0 ? 2 : 3); g.strip([[[q * .024, .2, -.13], [0, .204, -.13]], [[q * .046, .142, -.33], [0, .148, -.34]]], [c.back, c.tail], 6); g.strip([[[q * .034, .13, .01], [q * .042, .13, .02]], [[q * .034, 0, .015], [q * .042, 0, .015]], [[q * .02, .004, .05], [q * .058, .004, .05]]], [c.leg], q > 0 ? 4 : 5, [0, 0, 1]); }
  return g.done();
}
// pose: how far the wings are open, wing beat (−1 to 1), nod (0 to 1, or how far the head is thrust forward when negative), stride
const BIRD = `float o=pose.x,b=pose.y,nod=max(0.,pose.z),fwd=max(0.,-pose.z);
  if(part>1.5&&part<3.5){float q=part<2.5?1.:-1.,w=clamp((abs(p.x)-.05)/.49,0.,1.);float th=.12+1.35*clamp((p.z+.17)/.3,0.,1.),k=1.-w*w*.62,zz=.1-w*.34-.03*(th-.8);vec3 rim=vec3(q*sin(th),cos(th),0.),shut=vec3(rim.x*.099*k,.207+zz*.2+rim.y*.107*k,zz);float up=b*(.75+w*.5);vec3 wide=vec3(q*(.05+w*.5*cos(up*.8)),.255+sin(up)*w*.46,p.z-w*w*.05*(1.-b));p=mix(shut,wide,o);
#ifdef STANDARD
vNormal=normalize(mix(normalize(normalMatrix*mat3(instanceMatrix)*rim),vNormal,o));
#endif
}
  if(part>.5&&part<1.5){vec3 c=vec3(0.,.225,.1);float a=nod*1.75-o*.35;p-=c;p.yz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.yz;p+=c;p.z+=fwd*.045+nod*.03;p.y-=nod*.05;}
  if(part>3.5&&part<5.5){float q=part<4.5?1.:-1.,s=sin(pose.w)*q;p.z+=s*.05*(1.-p.y*6.)*step(p.y,.12);p.y+=max(0.,cos(pose.w)*q)*.03*step(p.y,.12);p=mix(p,vec3(p.x,.15,p.z*.4-.1),o);}
  if(part>5.5){p.x*=1.+o*1.6*smoothstep(-.16,-.3,p.z);}
  if(part<.5||part>5.5){float a=nod*.42;vec3 c=vec3(0.,.17,0.);p-=c;p.yz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.yz;p+=c;}`;

export class Birds {
  // spots: [s, d] of each group on the street's path
  constructor(kind, spots, path, ground, seed = 9) {
    const r = rng(seed), c = COAT[kind]; this.kind = kind; this.size = c.size; this.all = []; this.groups = spots.map(([s, d]) => { const [x, z] = path.pos(s, d), g = { x, z, calm: 0, up: false, t: 0, turn: r() < .5 ? 1 : -1, list: [] }; for (let i = 0; i < c.n; i++) { const [hx, hz] = path.pos(s + (r() - .5) * 6, d + (r() - .5) * (kind === 'gull' ? 1.6 : 3)); const y = ground(s, d), b = { x: hx, z: hz, hx, hz, y, hy: y, vx: 0, vy: 0, vz: 0, a: r() * 6.28, want: r() * 6.28, fly: -1, r: r(), act: 'stand', t: r() * 3, open: 0, nod: 0, gait: r() * 6, wait: 0 }; g.list.push(b); this.all.push(b); } return g; });
    const { mesh, pose } = creature(birdShape(c), max(1, this.all.length), BIRD, 'bird'); mesh.visible = this.all.length > 0; mesh.count = this.all.length; this.mesh = mesh; this.pose = pose; this.stirred = 0; this.close = 99; this.near = null;
  }
  // cat: { x, z, speed, loud }
  update(dt, t, cat) {
    let k = 0; this.close = 99; this.near = null; this.took = null; for (const g of this.groups) {
      const far = hypot(g.x - cat.x, g.z - cat.z); if (far > 75) { k += g.list.length; continue; }
      if (g.up) { g.t += dt; if (g.t > 6.5 && far > 8) g.up = false; } else for (const b of g.list) { const d = hypot(b.x - cat.x, b.z - cat.z); if (d < 2.4 + b.r * 1.3 && b.fly < 0 && (cat.speed > 1.2 || cat.loud || d < 1.1)) { g.up = true; g.t = 0; g.from = [cat.x, cat.z]; this.took = g; for (const q of g.list) q.wait = hypot(q.x - b.x, q.z - b.z) * .09 + q.r * .22; break; } } // one bird startles and the alarm spreads outwards
      for (const b of g.list) { this.bird(b, g, dt, t, cat, k); const d = hypot(b.x - cat.x, b.z - cat.z); if (d < this.close) { this.close = d; this.near = b; } k++; }
    } this.mesh.instanceMatrix.needsUpdate = this.pose.needsUpdate = true;
  }
  bird(b, g, dt, t, cat, k) {
    let bank = 0, beat = 0, pitch = 0; if (g.up && b.fly < 0 && (b.wait -= dt) < 0) { b.fly = 0; b.down = false; const a = atan2(b.x - g.from[0], b.z - g.from[1]) + (b.r - .5) * .9; b.vx = sin(a) * 2.6; b.vz = cos(a) * 2.6; b.vy = 3.4 + b.r * 1.2; }
    if (b.fly >= 0) { // airborne: climb hard, wheel round together, then glide back down when it is quiet
      b.fly += dt; const home = !g.up, w = t * .55 * g.turn + b.r * 1.5, R = 8 + b.r * 4, tx = home ? b.hx : g.x + sin(w) * R, tz = home ? b.hz : g.z + cos(w) * R, dx = tx - b.x, dz = tz - b.z, dist = hypot(dx, dz), ty = home ? b.hy + min(7, dist * .42) : b.hy + 6.5 + b.r * 2.5 + sin(t * .7 + b.r * 9), v = home ? clamp(dist * 1.1, 1.3, 6) : 6.5, e = 1 - exp(-dt * (home ? 2.6 : 1.5));
      const was = atan2(b.vx, b.vz); b.vx += (dx / (dist || 1) * v - b.vx) * e; b.vz += (dz / (dist || 1) * v - b.vz) * e; b.vy += (clamp((ty - b.y) * 1.3, -3, 3.6) - b.vy) * (1 - exp(-dt * 3)); b.x += b.vx * dt; b.y = max(b.hy, b.y + b.vy * dt); b.z += b.vz * dt;
      bank = clamp(near(atan2(b.vx, b.vz) - was) / max(dt, .001) * .28, -.8, .8); b.a = atan2(b.vx, b.vz); const work = clamp(.35 + b.vy * .3 + (home && dist < 3 ? .8 : 0), 0, 1); b.flap = (b.flap || b.r * 6) + dt * lerp(16, 34, work) * (this.kind === 'gull' ? .6 : 1); const glide = this.kind === 'gull' || home ? work : max(work, sin(t * .9 + b.r * 12) > .2 ? .9 : .12); beat = sin(b.flap) * glide + .18; pitch = -clamp(b.vy * .13, -.35, .5) - (home && dist < 2.2 ? .55 : 0); b.open = min(1, b.open + dt * 9);
      if (home && dist < .35 && b.y - b.hy < .22) { b.fly = -1; b.y = b.hy; b.act = 'stand'; b.t = .6 + b.r; }
    } else { // on the ground: a few steps, a peck, a look round
      b.open = max(0, b.open - dt * 5); b.t -= dt; const d = hypot(b.x - cat.x, b.z - cat.z), wary = d < 4.2; if (b.t < 0) { const q = Math.random(); b.act = wary ? 'walk' : q < .45 ? 'peck' : q < .8 ? 'walk' : 'stand'; b.t = b.act === 'walk' ? .7 + q * 1.8 : b.act === 'peck' ? .8 + q * 2.4 : .5 + q * 2; const back = hypot(b.x - b.hx, b.z - b.hz) > 2.2; b.want = wary ? atan2(b.x - cat.x, b.z - cat.z) + (q - .5) : back ? atan2(b.hx - b.x, b.hz - b.z) : b.a + (Math.random() - .5) * 2.4; }
      const turn = near(b.want - b.a); b.a += clamp(turn, -4 * dt, 4 * dt); let v = 0; if (b.act === 'walk') { v = (wary ? .62 : .3) * (abs(turn) < 1 ? 1 : .3); b.x += sin(b.a) * v * dt; b.z += cos(b.a) * v * dt; b.gait += v * dt * 34; }
      // the head holds still while the body walks up to it, then snaps forward
      const cycle = (b.gait / PI) % 1, thrust = v ? -(cycle < .72 ? .9 * (1 - cycle / .72) : .9 * (cycle - .72) / .28) : 0, peck = b.act === 'peck' ? clamp(sin(t * 8.5 + b.r * 30) * 1.7 - .2, .25, 1) : 0; b.nod += ((peck || thrust) - b.nod) * (1 - exp(-dt * 26));
    }
    this.mesh.setMatrixAt(k, M.compose(P3.set(b.x, b.y, b.z), Q.setFromEuler(E.set(pitch, b.a, -bank, 'YXZ')), S3.setScalar(this.size * (.93 + b.r * .14)))); this.pose.setXYZW(k, b.open, beat, b.nod, b.gait);
  }
}

// ── rats ── Few, quick and shy. One slips out from behind the bin bags, stops to sniff, and is gone.
function ratShape() { // part 1: legs, 2: tail, 0: the rest
  const g = shaper(), c = '#4a4038', d = '#3c342e', k = '#9a6f66'; g.egg(0, .066, -.045, .052, .054, .098, c, 0, { n: 10, rotX: -.06 }); g.egg(0, .06, .055, .042, .043, .066, d, 0, { taper: .25 }); g.egg(0, .058, .125, .028, .026, .052, d, 0, { taper: .55, rotX: .22 }); g.egg(0, .046, .176, .006, .005, .006, k, 0, { n: 5 });
  for (const q of [-1, 1]) { g.egg(q * .025, .087, .092, .015, .016, .006, k, 0, { n: 6 }); g.egg(q * .019, .07, .135, .004, .005, .005, '#0c0a0a', 0, { n: 5 }); g.egg(q * .034, .02, .07, .009, .022, .012, d, 1, { n: 5 }); g.egg(q * .042, .02, -.085, .011, .022, .018, d, 1, { n: 5 }); }
  const rows = []; for (let i = 0; i <= 9; i++) { const u = i / 9, w = .0095 * (1 - u * .75); rows.push([[-w, .05 - .036 * min(1, u * 2.2), -.125 - u * .24], [w, .05 - .036 * min(1, u * 2.2), -.125 - u * .24]]); } g.strip(rows, [k], 2); g.strip(rows.map(([a, b]) => [[0, a[1] + b[0], a[2]], [0, a[1] - b[0], a[2]]]), [k], 2, [1, 0, 0]); return g.done();
}
// pose: stride, how fast it runs, nose lift
const RAT = `float s=pose.y;if(part>.5&&part<1.5){float f=p.z>0.?1.:-1.,q=p.x>0.?1.:-1.,a=pose.x+(f>0.?0.:2.6)+(q>0.?0.:.7);p.z+=sin(a)*.03*s;p.y+=max(0.,cos(a))*.018*s;}
  if(part<.5){p.y+=(sin(pose.x*1.0)*.5+.5)*.014*s*smoothstep(.12,-.1,abs(p.z));p.y+=pose.z*max(0.,p.z+.02)*.55;}
  if(part>1.5){float w=clamp((-p.z-.125)/.24,0.,1.);p.x+=sin(pose.x*.5+w*4.)*w*(.022+.02*s)+sin(pose.w*1.3+w*3.)*w*.02;p.y+=s*w*(1.-w)*.05;}`;

export class Rats {
  // runs: [[s, d] hiding place, [s, d] hiding place]
  constructor(runs, path, ground) {
    this.list = runs.map((ends, i) => ({ ends: ends.map(([s, d]) => { const [x, z] = path.pos(s, d); return { x, z, y: ground(s, d) }; }), at: i % 2, wait: 4 + i * 3.7, state: 'hid', k: 0, u: 0, v: 0, gait: 0, x: 0, y: 0, z: 0, a: 0, nose: 0, size: .92 + (i * .37 % 1) * .24 }));
    const { mesh, pose } = creature(ratShape(), max(1, runs.length), RAT, 'rat'); mesh.visible = runs.length > 0; mesh.count = runs.length; this.mesh = mesh; this.pose = pose;
  }
  update(dt, t, cat) {
    const out = this.list.filter(q => q.state !== 'hid').length; this.list.forEach((q, i) => {
      if (q.state === 'hid') { // waits for a quiet moment, and never while the cat is on top of its hiding place
        const e = q.ends[q.at], d = hypot(e.x - cat.x, e.z - cat.z); if (d < 38) q.wait -= dt; if (q.wait < 0 && out < 2 && d > 4.5) { const o = q.ends[1 - q.at]; if (hypot(o.x - cat.x, o.z - cat.z) > 3) { q.state = 'peek'; q.t = 1 + Math.random(); q.u = 0; q.stops = [.22 + Math.random() * .25, .6 + Math.random() * .2]; } else q.wait = 3; } q.k = max(0, q.k - dt * 7);
      } else {
        const A = q.ends[q.at], B = q.ends[1 - q.at], L = hypot(B.x - A.x, B.z - A.z); let d = hypot(q.x - cat.x, q.z - cat.z); if (q.u === 0) d = hypot(A.x - cat.x, A.z - cat.z); if (q.state !== 'flee' && d < 3.4) { q.state = 'flee'; if (q.u < .3) { q.at = 1 - q.at; q.u = 1 - q.u; } }
        q.k = min(1, q.k + dt * 6); q.t -= dt; const want = q.state === 'flee' ? 4.6 : q.state === 'dash' ? 2.1 : 0; q.v += (want - q.v) * (1 - exp(-dt * 14)); q.u = min(1, q.u + q.v * dt / L); if (q.state === 'peek' && q.t < 0) q.state = 'dash'; if (q.state === 'dash' && q.stops.length && q.u > q.stops[0]) { q.stops.shift(); q.state = 'peek'; q.t = .35 + Math.random() * .8; }
        if (q.u >= 1) { q.state = 'hid'; q.at = 1 - q.at; q.wait = 11 + Math.random() * 22; }
        const a = q.ends[q.at === undefined ? 0 : q.at], F = q.state === 'hid' ? q.ends[1 - q.at] : a, G = q.state === 'hid' ? q.ends[q.at] : q.ends[1 - q.at], bend = sin(q.u * PI) * .35 * (i % 2 ? 1 : -1), dx = G.x - F.x, dz = G.z - F.z, x = F.x + dx * q.u + dz / L * bend, z = F.z + dz * q.u - dx / L * bend, dir = atan2(dx, dz) + cos(q.u * PI) * .35 * PI / L * (i % 2 ? 1 : -1); q.x = x; q.z = z; q.y = lerp(F.y, G.y, q.u); q.a += near(dir - q.a) * (1 - exp(-dt * 16)); q.gait += q.v * dt * 26; q.nose += ((q.state === 'peek' ? .55 + sin(t * 15) * .25 : 0) - q.nose) * (1 - exp(-dt * 12));
      }
      this.mesh.setMatrixAt(i, M.compose(P3.set(q.x, q.y, q.z), Q.setFromEuler(E.set(0, q.a, 0)), S3.setScalar(max(.0001, q.k * q.size)))); this.pose.setXYZW(i, q.gait, min(1, q.v / 2), q.nose, t);
    }); this.mesh.instanceMatrix.needsUpdate = this.pose.needsUpdate = true;
  }
}
