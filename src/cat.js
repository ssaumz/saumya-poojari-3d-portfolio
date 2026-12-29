// The cat. Anatomy grown from a distance field, a coat of shell fur, and legs that plant their feet.
import * as THREE from './three.js';
import { polygonize, smin, smax, egg, noise } from './sdf.js';
import { BONES, REST, H } from './cat.shape.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), { abs, min, max, sin, cos, atan2, acos, hypot, exp, PI } = Math, TAU = PI * 2;
const clamp = (x, a, b) => max(a, min(b, x)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;

const geometryOf = o => { const g = new THREE.BufferGeometry(), F = (n, a, k) => g.setAttribute(n, new THREE.BufferAttribute(a, k)); F('position', o.pos, 3); F('normal', o.nor, 3); F('skinIndex', o.si, 4); F('skinWeight', o.sw, 4); g.setIndex(new THREE.BufferAttribute(o.idx, 1)); return g; };

// ── coat ──
// How long the hair is at a point of the resting body: short on the face and paws, longer on the ruff, belly and tail
function coat(x, y, z) {
  const X = abs(x), hz = z - H[2], hy = y - H[1]; if (z > .47 && y > .7) { const face = ss(-.03, .09, hz), ruff = ss(.04, .08, X) * ss(.02, -.05, hy); return lerp(lerp(.018, .0065, face), .021, ruff * (1 - face)) * ss(.018, .034, hypot(X - .058, hy - .016, hz - .085)) * ss(.012, .024, hypot(X, hy + .012, hz - .143)); }
  let l = .02; if (z < -.5) l = .03; else if (y < .47 && y > .3 && X < .1) l = .032; else if (z > .3 && y < .7) l = .031; if (y < .3 && z > -.6) l *= .32 + .68 * ss(.06, .3, y); return l;
}
// A black coat takes only a little of the colour of a sunset, so the cat stays a black cat in every light
const BLACK = '{float lum=dot(outgoingLight,vec3(.2126,.7152,.0722));outgoingLight=mix(lum*vec3(.95,.97,1.08),outgoingLight,.3)*.84;}';
const FURV = 'attribute float shell,len;uniform float shells;varying vec3 vRest,vDir;varying float vH,vL;\n';
function fur(source, shells) { // the same skinned mesh drawn a few times, each a little further out, keeping only the strands
  const g = new THREE.InstancedBufferGeometry(); for (const k in source.attributes) g.setAttribute(k, source.attributes[k]); g.setIndex(source.index); g.instanceCount = shells;
  const p = source.attributes.position, len = new Float32Array(p.count); for (let i = 0; i < p.count; i++) len[i] = coat(p.getX(i), p.getY(i), p.getZ(i)); g.setAttribute('len', new THREE.BufferAttribute(len, 1)); g.setAttribute('shell', new THREE.InstancedBufferAttribute(Float32Array.from({ length: 24 }, (_, i) => i + 1), 1));
  const m = new THREE.MeshStandardMaterial({ color: '#17151a', roughness: .82, envMapIntensity: .7 }); m.count = { value: shells };
  m.onBeforeCompile = s => {
    s.uniforms.shells = m.count; // hair lies back along the body and down the legs
    s.vertexShader = FURV + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vRest=position;vH=shell/shells;vL=len;{float leg=smoothstep(.42,.28,position.y)*step(-.6,position.z);vec3 back=mix(vec3(0.,-.28,-1.),vec3(0.,-1.,-.15),leg);if(position.z>.5&&position.y>.7)back=normalize(vec3(position.x*3.,(position.y-.81)*4.,-1.));back-=normal*dot(back,normal);transformed+=(normal*vH*.72+back*vH*vH*.95)*len;vDir=back;}`).replace('#include <skinning_vertex>', '#include <skinning_vertex>\n{mat4 dm=skinWeight.x*boneMatX+skinWeight.y*boneMatY+skinWeight.z*boneMatZ+skinWeight.w*boneMatW;vDir=normalMatrix*mat3(dm)*vDir;}');
    s.fragmentShader = 'varying vec3 vRest,vDir;varying float vH,vL;\nfloat h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      {if(vL<.002)discard;vec3 q=vRest*150.,c=floor(q);float k=h31(c),far=smoothstep(.35,1.2,length(fwidth(q)));vec3 o=vec3(h31(c+7.),h31(c+13.),h31(c+29.))*.4+.3;float d=mix(length(fract(q)-o),.3,far);
      if(d>.78*(1.-pow(vH/(.5+.5*k),1.5)))discard;float cl=h31(floor(vRest*38.)+3.);diffuseColor.rgb*=mix(.22,1.5,vH*vH)*(.72+k*.4+cl*.22);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.25,1.02,.82),cl*.5);}`)
      .replace('#include <opaque_fragment>', `#if NUM_DIR_LIGHTS>0
      {vec3 T=normalize(vDir+normal*.35),Lh=directionalLights[0].direction,Vv=normalize(vViewPosition),Hh=normalize(Lh+Vv);float th=dot(T,Hh),sh=pow(max(0.,1.-th*th),26.)*smoothstep(-.25,.5,dot(normal,Lh));outgoingLight+=directionalLights[0].color*vec3(.052,.050,.056)*sh*vH;}
      #endif
      {float rf=pow(1.-clamp(dot(normalize(normal),normalize(vViewPosition)),0.,1.),3.5);outgoingLight+=vec3(.030,.030,.040)*rf*(.3+vH);}
${BLACK}
#include <opaque_fragment>`);
  }; m.customProgramCacheKey = () => 'fur3'; return new THREE.SkinnedMesh(g, m);
}
// A wet eye behind almond lids: amber iris with fibres, a dark ring, and a slit pupil that opens in the dark
function eyeMaterial(u) {
  const m = new THREE.MeshStandardMaterial({ color: '#fff', roughness: .05, envMapIntensity: 1.4 }); m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u); s.vertexShader = 'attribute float side;varying vec3 vE;varying float vS;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvE=position/.0275;vE.x*=side;vS=side;');
    s.fragmentShader = 'varying vec3 vE;varying float vS;uniform float open,lid;uniform vec2 look;float lidm;\n' + s.fragmentShader.replace('#include <color_fragment>', `vec2 q=vE.xy-vec2(look.x*vS,look.y);float r=length(q),a=atan(q.y,q.x),f=sin(a*37.+sin(a*11.)*2.)*.5+.5;vec2 e=mat2(.94,-.33,.33,.94)*vE.xy;float top=mix(.80*(1.-e.x*e.x*.95),-.42,lid),bot=-.66*(1.-e.x*e.x*1.05);
      lidm=smoothstep(top-.05,top+.05,e.y)+smoothstep(bot+.05,bot-.05,e.y);lidm=clamp(lidm,0.,1.);float edge=smoothstep(top-.30,top,e.y)*.75;
      vec3 i=mix(vec3(.78,.60,.10),vec3(.62,.30,.03),smoothstep(.2,.85,r))*(.7+.45*f*smoothstep(.16,.5,r));i=mix(i,vec3(.52,.58,.16),.35*smoothstep(.55,.3,r));i*=1.-.92*smoothstep(.74,.92,r);float p=length(vec2(q.x/mix(.13,.5,open),q.y/.72));i*=smoothstep(.9,1.05,p);
      diffuseColor.rgb=mix(i*(1.-edge),vec3(.012,.011,.013),lidm);`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.05,.8,lidm);').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance=i*(1.-edge)*(1.-lidm)*.32;'); }; m.customProgramCacheKey = () => 'eye3'; return m;
}
function holo() {
  const m = new THREE.MeshStandardMaterial({ color: '#0a3a44', emissive: '#0c4a50', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'float rf=pow(1.-clamp(dot(normalize(normal),normalize(vViewPosition)),0.,1.),1.5);outgoingLight+=vec3(.14,.92,.80)*rf*1.3;outgoingLight*=.62+.38*step(.5,fract(gl_FragCoord.y*.16));\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'holo'; return m;
}
const mesh = (g, m) => { const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(g.pos, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(g.nor, 3)); b.setIndex(g.idx); const o = new THREE.Mesh(b, m); o.castShadow = o.receiveShadow = true; return o; };

// ── legs: two-bone solves in the plane of the walk. Angles are of the vector (y, z), so a turn about x simply adds.
const ang = (a, b) => atan2(REST[b][2] - REST[a][2], REST[b][1] - REST[a][1]), dist = (a, b) => hypot(REST[b][1] - REST[a][1], REST[b][2] - REST[a][2]);
const FRONT = { L: [dist('fuL', 'flL'), dist('flL', 'fpL'), dist('fpL', 'ftL')], A: [ang('fuL', 'flL'), ang('flL', 'fpL'), ang('fpL', 'ftL')], bend: 1 }, HIND = { L: [dist('huL', 'hlL'), dist('hlL', 'hpL'), dist('hpL', 'htL')], A: [ang('huL', 'hlL'), ang('hlL', 'hpL'), ang('hpL', 'htL')], bend: -1 };
// Where the paws stand, from the middle of the body: x, z. A standing cat never has them perfectly square.
const FEET = { fL: [.082, .236], fR: [-.082, .204], hL: [.088, -.425], hR: [-.088, -.385] }, REACH = .5;
const TAIL = [90, 76, 62, 50, 40, 34]; // stiffness of each joint, root to tip
// Stride for a given speed: v in body units a second. The stride length grows with speed, so the legs never have to skate to keep up.
export function gait(v) { const tr = ss(2.6, 4.6, v), ga = ss(8, 11, v), duty = lerp(lerp(.64, .46, tr), .25, ga), travel = lerp(lerp(.44, .66, tr), .80, ga); return { tr, ga, duty, T: clamp(travel / (max(v, .01) * duty), .22, .95) }; }
const inv = new THREE.Matrix4(), at = new THREE.Vector3(), turn = (y, z, a) => [y * cos(a) - z * sin(a), y * sin(a) + z * cos(a)], near = a => atan2(sin(a), cos(a));

export class Cat {
  constructor(shape) { // shape: what grow() in cat.shape.js returns
    this.group = new THREE.Group(); this.b = {}; const list = [];
    for (const [name, parent, x, y, z] of BONES) { const bone = new THREE.Bone(); bone.rest = V(x, y, z); bone.position.copy(bone.rest); if (parent) { bone.position.sub(this.b[parent].rest); this.b[parent].add(bone); } list.push(bone); this.b[name] = bone; bone.home = bone.position.clone(); }
    this.geometry = geometryOf(shape); this.skin = new THREE.MeshStandardMaterial({ color: '#0b0a0c', roughness: .8, envMapIntensity: .5 }); this.skin.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', BLACK + '\n#include <opaque_fragment>'); };
    this.mesh = new THREE.SkinnedMesh(this.geometry, this.skin); this.mesh.add(this.b.hips); this.group.add(this.mesh); this.group.updateMatrixWorld(true); this.skeleton = new THREE.Skeleton(list); this.mesh.bind(this.skeleton); this.mesh.castShadow = true; this.mesh.frustumCulled = false;
    this.fur = fur(this.geometry, 12); this.group.add(this.fur); this.fur.bind(this.skeleton, this.mesh.bindMatrix); this.fur.frustumCulled = false; this.fur.receiveShadow = true;
    this.eye = { open: { value: .4 }, lid: { value: 0 }, look: { value: new THREE.Vector2() } }; this.night = .4; this.face(); this.scarf('#ffb02e');
    Object.assign(this, { still: 0, act: null, next: 4, squash: 0, fall: 0, paw: 0, sleep: 0, rest: 0, gazeY: 0, gazeX: 0, wander: 0, wait: 1, phase: 0, sit: 0, t: 0, blink: 3, slow: 0, go: 0, v: 0, acc: 0, air: 0, turn: 0, spin: 0, look: 0, crouch: 0, hunt: 0, alert: 0, flick: [0, 0], on: () => {} });
    this.tail = TAIL.map(() => [0, 0, 0, 0]); this.reset();
  }
  face() {
    const h = this.b.head, o = V(H[0] - REST.head[0], H[1] - REST.head[1], H[2] - REST.head[2]), at = (m, x, y, z, p = h) => { m.position.set(x, y, z); if (p === h) m.position.add(o); p.add(m); return m; };
    const eyeM = eyeMaterial(this.eye), inner = new THREE.MeshStandardMaterial({ color: '#5a3f3e', roughness: .75, side: THREE.DoubleSide }), out = new THREE.MeshStandardMaterial({ color: '#100e11', roughness: .85, side: THREE.DoubleSide }), leather = new THREE.MeshStandardMaterial({ color: '#171213', roughness: .34 });
    this.ears = []; for (const x of [1, -1]) {
      const g = new THREE.SphereGeometry(.0275, 28, 22); g.setAttribute('side', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(x), 1)); const e = at(new THREE.Mesh(g, eyeM), .0525 * x, .017, .0735); e.rotation.set(-.06, .4 * x, 0);
      // an ear is a curled leaf: thick at the root, thin and slightly rounded at the tip
      const ear = at(new THREE.Group(), .055 * x, .055, -.012), P = [], Q = [], I = [], n = 12, m = 10; ear.rotation.set(-.12, .5 * x, -.34 * x); for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const v = j / m, u = i / n * 2 - 1, w = .049 * Math.pow(max(0, 1 - v), .62) * (1 + .25 * sin(v * PI)), c = .034 * (1 - v * .75), X = u * w, Z = -c * (1 - u * u) + .012 * v * v - .004, Y = v * .112 - .016 * u * u * (1 - v); P.push(X, Y, Z); Q.push(X * .93, Y * .97 - .001, Z + .0045 + .002 * (1 - v)); if (i && j) { const a = j * (n + 1) + i; I.push(a - n - 2, a - n - 1, a, a - n - 2, a, a - 1); } }
      const leaf = (p, mat) => { const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); b.setIndex(I); b.computeVertexNormals(); const q = new THREE.Mesh(b, mat); q.castShadow = true; ear.add(q); }; leaf(P, out); leaf(Q, inner); this.ears.push(ear);
      const tuft = []; for (let k = 0; k < 16; k++) { const u = (k / 15 - .5) * 1.5, l = .03 + .022 * sin(k * 7.1); tuft.push(u * .042, .004, -.012, u * .026 - .012 * x, l, .014); } const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(tuft, 3)); ear.add(new THREE.LineSegments(tg, new THREE.LineBasicMaterial({ color: '#3a3438' })));
      const W = []; for (let k = 0; k < 7; k++) { let p = [.024, -.024 - (k % 3) * .008, .118 + (k % 2) * .008]; const yaw = .35 + (k % 4) * .16, up = .16 - k * .075, l = .13 + (k % 3) * .02; for (let j = 1; j <= 5; j++) { const t = j / 5, q = [.024 + cos(yaw * .4) * l * t, p[1] + 0, .118 + sin(yaw) * l * .3 * t - .05 * t * t]; q[1] = -.024 - (k % 3) * .008 + up * l * t - .035 * t * t; W.push(p[0] * x, p[1], p[2], q[0] * x, q[1], q[2]); p = q; } } const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(W, 3)); at(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: '#c9c4c8', transparent: true, opacity: .3 })), 0, 0, 0);
    }
    at(mesh(polygonize((x, y, z) => { const X = abs(x); let d = smin(egg(X, y, z, [.0045, .002, 0], [.0085, .0062, .0075]), egg(X, y, z, [0, -.006, .001], [.0045, .006, .006]), .005); return smax(d, -(hypot((X - .0095) * .8, y + .0005, z - .006) - .0032), .003); }, [-.018, -.018, -.014], [.018, .014, .014], .0019), leather), 0, -.012, .1435);
    const line = new THREE.MeshStandardMaterial({ color: '#060506', roughness: .9 }); for (const x of [1, -1]) at(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, -.022, .1415), V(.0015 * x, -.036, .135), V(.013 * x, -.047, .126), V(.028 * x, -.045, .107), V(.038 * x, -.036, .085)]), 14, .0016, 6), line), 0, 0, 0);
    this.mouth = at(new THREE.Mesh(new THREE.SphereGeometry(.02, 16, 12), new THREE.MeshStandardMaterial({ color: '#7a3038', roughness: .45 })), 0, -.05, .098); this.mouth.visible = false;
  }
  scarf(color) { // a light cotton scarf, knotted at the side of the throat
    if (this.wrap) { this.cloth.color.set(color); return; } const g = this.wrap = new THREE.Group(), m = this.cloth = new THREE.MeshStandardMaterial({ color, roughness: .92 }), f = (x, y, z, k = 1) => (noise(x * 34, y * 60, z * 34) * .009 + noise(x * 70 + 5, y * 40, z * 70) * .004) * k;
    g.position.set(0, .055, .062); g.rotation.x = .66; this.b.neck.add(g); g.add(mesh(polygonize((x, y, z) => { const a = atan2(z, x), r = hypot(x, z * .98) - .1; return hypot(r * 1.25, (y - .006 * sin(a * 2 + 1) - .01 * sin(a)) * .62) - .0185 + f(x, y, z); }, [-.15, -.06, -.15], [.15, .06, .15], .0085), m)); g.add(mesh(polygonize((x, y, z) => egg(x, y, z, [.062, -.012, .088], [.025, .021, .02]) + f(x, y, z, .7), [.02, -.05, .05], [.105, .03, .125], .0075), m));
    this.tails = []; for (const [x, l, y] of [[.012, .16, .2], [-.012, .125, -.25]]) { const p = new THREE.Group(); p.position.set(.066 + x, -.022, .092); g.add(p); const s = mesh(polygonize((X, Y, Z) => { const t = clamp(-Y / l, 0, 1), w = .014 + .016 * t; return max(hypot(max(0, abs(X) - w), Z - .008 * sin(X * 110 + t * 3) * t) - .0055, Y - .002, -Y - l + abs(X) * .3); }, [-.05, -l - .02, -.03], [.05, .02, .03], .0062), m); s.rotation.y = y; p.add(s); this.tails.push(p); }
    const bell = new THREE.Mesh(new THREE.SphereGeometry(.0165, 16, 12), new THREE.MeshStandardMaterial({ color: '#c9a04a', metalness: 1, roughness: .28 })); bell.position.set(0, -.03, .122); g.add(bell);
  }
  // A hologram that copies every move. Used in the BalanX lab.
  twin() { const m = new THREE.SkinnedMesh(this.geometry, holo()); m.bindMode = THREE.DetachedBindMode; m.bind(this.skeleton, new THREE.Matrix4()); m.bindMatrixInverse.identity(); m.frustumCulled = false; m.matrixAutoUpdate = false; return m; }
  coat(shells) { this.most = shells; this.layers(shells); }
  layers(n) { if (n === this.fur.geometry.instanceCount) return; this.fur.geometry.instanceCount = n; this.fur.material.count.value = n; }
  // Layers of fur closer together than half a pixel can't be told apart, so only as many are drawn as the picture can show. px: pixels per metre at the cat
  comb(px) { const n = clamp(px * this.group.scale.x * .034 + 1.5, 4, this.most); if (Math.abs(n - this.fur.geometry.instanceCount) > .7) this.layers(Math.round(n)); }
  tap() { this.paw = 1; }
  // All four paws under the body again, after being picked up and put somewhere else
  reset() { this.feet = Object.fromEntries(Object.entries(FEET).map(([n, [x, z]]) => [n, { x, z, y: 0, u: 0, up: false, x0: x, z0: z, y0: 0, q0: 0, own: 0, tilt: 0, r0: 0, ex: 0, ey: 0, ez: 0 }])); this.phase = 0; this.v = this.go = this.air = this.spin = 0; this.vel = [0, 0]; }
  // Little things a cat does when nobody asks it to. Returns how far into the pose it is, 0 to 1.
  idle(dt, busy) {
    if (busy) { this.still = 0; this.act = null; this.next = 3.5; } else this.still += dt; const lie = this.still > 24 && this.sit > .5, nap = this.still > 52 && lie; this.rest += ((lie ? 1 : 0) - this.rest) * (1 - exp(-dt * (lie ? 1.5 : 7))); this.sleep += ((nap ? 1 : 0) - this.sleep) * (1 - exp(-dt * (nap ? .9 : 7)));
    if (!busy && !nap && !this.act && (this.next -= dt) < 0) {
      const l = this.hunt > .3 ? [] : this.rest > .3 ? [['yawn', 2], ['ear', .5], ['tail', 2.4], ['slow', 2.2], ['glance', 3.2]] : this.sit > .8 ? [['glance', 3], ['groom', 4.6], ['groom', 3.4], ['yawn', 2], ['ear', .5], ['tail', 2.4], ['slow', 2.2]] : this.sit < .1 ? [['glance', 2.8], ['shift', 2.2], ['shift', 2.8], ['sniff', 2.6], ['sniff', 2], ['stretch', 3], ['shake', .95], ['ear', .5]] : [];
      const pick = l.filter(q => q[0] !== this.last); if (pick.length) { const [name, dur] = pick[Math.floor(Math.random() * pick.length)]; this.act = { name, dur, t: 0 }; this.last = name; this.side = Math.random() < .5 ? -1 : 1; this.on(name); } this.next = 3.5 + Math.random() * 6; }
    const a = this.act; if (!a) return 0; a.t += dt; if (a.t >= a.dur) { this.act = null; return 0; } const e = min(.5, a.dur * .3), k = min(1, a.t / e, (a.dur - a.t) / e); return k * k * (3 - 2 * k);
  }
  // Put a paw at (y, z) in the cat's own space. pitch: turn of the foot. root: where the limb hangs and how far its parent has turned.
  limb(names, D, root, y, z, pitch) {
    const [L1, L2, L3] = D.L, jy = y - cos(D.A[2] + pitch) * L3, jz = z - sin(D.A[2] + pitch) * L3; let dy = jy - root[0], dz = jz - root[1], d = hypot(dy, dz); const m = (L1 + L2) * .998; this.far = d > m; if (d > m) { dy *= m / d; dz *= m / d; d = m; } d = max(d, abs(L1 - L2) * 1.05);
    const a = atan2(dz, dy), A = acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1)), a1 = a + A * D.bend, ey = root[0] + cos(a1) * L1, ez = root[1] + sin(a1) * L1, a2 = atan2(root[1] + dz - ez, root[0] + dy - ey), r1 = near(a1 - D.A[0]), r2 = near(a2 - D.A[1]), b = this.b;
    b[names[0]].rotation.x = near(r1 - root[2]); b[names[1]].rotation.x = near(r2 - r1); b[names[2]].rotation.x = near(pitch - r2); return r2;
  }
  // Plans the four paws. A paw on the ground stays exactly where it was put while the body travels over it; a paw in the air heads for
  // the spot it will need next. move: how far the body went this frame [sideways, forwards, turn], in body units.
  steps(dt, move, G, s) {
    const { ga, duty, T } = G, [mx, mz, my] = move, cs = cos(my), sn = sin(my), F = this.feet, run = s.grounded && this.v > .35, off = { hL: 0, hR: lerp(.5, .12, ga), fL: lerp(lerp(.25, .5, G.tr), .5, ga), fR: lerp(lerp(.75, 1, G.tr), .64, ga) }, h = lerp(lerp(.055, .085, G.tr), .115, ga);
    if (run) this.phase = (this.phase + dt / T) % 1; const flying = Object.values(F).filter(f => f.up).length, narrow = lerp(1, .5, this.go * (1 - ga * .4)); let step = 0;
    for (const n in F) {
      const f = F[n], front = n[0] === 'f', q = (this.phase + off[n]) % 1, [X, Z] = FEET[n], on = duty * (front ? lerp(1, .72, ga) : 1), st = T * on * .5, x = f.x - mx, z = f.z - mz; if (s.grounded && !f.up) { f.x = x * cs - z * sn; f.z = x * sn + z * cs; f.y *= exp(-dt * 45); }
      const [vx, vz] = this.vel, w = this.spin, tx = X * narrow + clamp((vx + w * Z) * st, -.16, .16), tz = Z + (run ? (front ? -.025 : -.01) : 0) + clamp((vz - w * X) * st, -REACH, REACH), lift = () => { f.up = true; f.u = 0; f.x0 = f.x; f.z0 = f.z; f.y0 = f.y; f.q0 = q; f.r0 = f.tilt; };
      if (!s.grounded) { f.up = false; continue; }
      if (!f.up) {
        if (run) { const far = hypot(f.x - X, f.z - Z) > REACH + .14; if ((q >= on && q < on + (1 - on) * .55) || far) { lift(); f.own = q >= on ? 0 : .13; } }
        else { const e = hypot(f.x - X, f.z - Z), pair = F[(front ? 'h' : 'f') + (n[1] === 'L' ? 'R' : 'L')]; if (e > .07 && (flying + step === 0 || (flying + step === 1 && pair.up)) && this.sit < .3) { lift(); f.own = clamp(.13 + e * .22, .14, .24); step++; } } // set the paws straight after stopping or turning on the spot
      } else {
        if (!run && !f.own) f.own = .16; if (f.own) f.u += dt / f.own; else { const left = q < on ? 0 : (1 - q) / max(.001, 1 - f.q0); f.u = max(f.u, 1 - left); }
        const u = min(1, f.u), u2 = u * u, u3 = u2 * u, dur = f.own || (1 - f.q0) * T, m = -.3 * vz * dur, a = 2 * u3 - 3 * u2 + 1, b = 3 * u2 - 2 * u3, k = u3 - 2 * u2 + u + u3 - u2, e = hypot(tx - f.x0, tz - f.z0); // leaves with the ground and comes back to meet it
        f.x = f.x0 * a + tx * b; f.z = f.z0 * a + tz * b + m * k; f.y = f.y0 * (1 - u) * (1 - u) + sin(PI * Math.pow(u, .8)) * (run ? h : clamp(e * .22, .02, .06));
        f.tilt = (run ? (front ? 1.7 * sin(PI * min(1, u * 1.15)) : .85 * sin(PI * u)) : .5 * sin(PI * u)) + (1 - ss(0, .3, u)) * f.r0; if (f.u >= 1) { f.up = false; f.own = 0; f.y = 0; f.tilt = 0; this.on('step', front, this.v); }
      }
      if (!f.up) f.tilt = ss(.08, .48, Z - f.z) * (front ? .55 : .85); // rolls over the toes as the body passes
    }
  }
  // s: speed, grounded, vy, turn, sit, meow, wind, crouch, hunt, gaze: [yaw, pitch, alertness] of something worth watching, move: [x, z, turn] since the last frame
  update(dt, s) {
    const size = this.group.scale.x || 1, busy = s.speed > .1 || !s.grounded || s.meow || s.crouch > 0 || this.paw > 0, k = this.idle(dt, busy), is = n => (this.act?.name === n ? k : 0), groom = is('groom'), yawn = is('yawn'), stretch = is('stretch'), sniff = is('sniff'), glance = is('glance') * (this.side || 1), shift = is('shift') * (this.side || 1), nod = this.sleep, Z = this.rest, b = this.b, mix = (a, c, r) => a + (c - a) * (1 - exp(-r * dt)), F = this.feet;
    this.paw = max(0, this.paw - dt * 1.7); this.t += dt; const t = this.t, move = s.move ? [s.move[0] / size, s.move[1] / size, s.move[2]] : [0, s.speed / size * dt, 0], was = this.v;
    this.v = mix(this.v, s.speed / size, 16); this.acc = mix(this.acc, (this.v - was) / max(dt, .001), 9); if (dt > 0) { this.vel[0] = mix(this.vel[0], move[0] / dt, 20); this.vel[1] = mix(this.vel[1], move[1] / dt, 20); this.spin = mix(this.spin, move[2] / dt, 16); }
    this.go = mix(this.go, s.grounded && s.speed > .1 ? 1 : 0, 10); this.sit = mix(this.sit, s.sit && !stretch ? 1 : 0, s.sit ? 4.2 : 9); this.turn = mix(this.turn, s.turn || 0, 8); this.crouch = mix(this.crouch, s.crouch || 0, 30); this.hunt = mix(this.hunt, s.hunt || 0, 3); this.alert = mix(this.alert, s.gaze?.[2] || 0, 6);
    const v = this.v, G = gait(v), { tr, ga } = G, g = this.go, S = this.sit * (1 - Z), vy = clamp((s.vy || 0) / 8, -1, 1), hunt = this.hunt * (1 - g) * (1 - S);
    // landing: the front paws take the weight first, the hind paws follow a moment later
    if (s.grounded && this.fall < -1.5) { this.squash = min(1, -this.fall / 10); this.land = 0; this.phase = .52; for (const n in F) { const f = F[n]; f.up = n[0] === 'h'; f.u = 0; f.x0 = f.x; f.z0 = f.z; f.y0 = f.y; f.own = f.up ? .13 : 0; f.r0 = f.tilt; } this.on('land', this.squash); } this.fall = s.grounded ? 0 : s.vy || 0; this.land = (this.land ?? 9) + dt; this.air = s.grounded ? mix(this.air, 0, 12) : mix(this.air, 1, 11); const A = this.air;
    this.steps(dt, move, G, s);
    const p = this.phase, c1 = cos(TAU * p), s1 = sin(TAU * p), c2 = cos(TAU * 2 * p), hit = this.squash, dipF = hit * ss(0, .05, this.land) * exp(-this.land * 7), dipH = hit * ss(.05, .16, this.land) * exp(-max(0, this.land - .1) * 7.5), low = this.crouch; // the shoulders give first, then the hips
    for (const n in b) b[n].rotation.set(0, 0, 0);
    const breathe = sin(t * 2) * .01 * (1 - g), hip = b.hips, shake = this.act?.name === 'shake' ? sin(t * 52) * k : 0, lean = clamp(this.acc * .004, -.1, .09) * g;
    // trunk: gallop flexes the back, sitting tips it up, stretching lowers the shoulders, a crouch loads the hind legs
    const flex = cos(TAU * (p - .08)) * ga * g; hip.position.y = hip.home.y + (-(.012 + .012 * tr) * c2 * (1 - ga) + .045 * sin(TAU * (p - .1)) * ga) * g - .025 * g * tr - S * .40 - Z * .40 - dipH * .17 - low * .15 - hunt * .1 + stretch * .02 + breathe * .3; hip.position.z = hip.home.z + S * .045 - low * .05; hip.position.x = -.014 * s1 * g * (1 - ga) + shift * .034; hip.position.y -= abs(shift) * .012;
    hip.rotation.set(-S * .98 + flex * .22 - A * vy * .42 + stretch * .34 + dipF * .3 - dipH * .12 - low * .1 + lean + hunt * .04, s1 * .05 * g * (1 - ga) + this.turn * .1 * g, c1 * .05 * g * (1 - ga) - this.turn * (.05 + .15 * ga) * g + shake * .13 + shift * .075); b.spine.rotation.set(-flex * .24 + S * .26 + breathe - stretch * .1 + Z * .04 + low * .06, -s1 * .07 * g * (1 - ga) + this.turn * .21, -c1 * .03 * g - shake * .06 - shift * .05); b.chest.rotation.set(-flex * .14 + S * .30 + breathe + A * vy * .14 - dipF * .1, -s1 * .04 * g * (1 - ga) + this.turn * .2, shake * .2 - shift * .02);
    const hx = hip.rotation.x, hp = [hip.position.y, hip.position.z], q1 = turn(b.spine.home.y, b.spine.home.z, hx), sp = [hp[0] + q1[0], hp[1] + q1[1]], sx = hx + b.spine.rotation.x, q2 = turn(b.chest.home.y, b.chest.home.z, sx), ch = [sp[0] + q2[0], sp[1] + q2[1]], cx = sx + b.chest.rotation.x, tap = sin(min(1, this.paw) * PI), legs = [];
    for (const c of 'LR') {
      // front leg: the shoulder blade slides with the stride
      let f = F['f' + c]; const sc = b['sc' + c]; f.rise = mix(f.rise || 0, g * (1 - ga * .5) * (f.up ? -.012 : .021 * (1 - ss(.02, .3, abs(f.z - FEET['f' + c][1])))), 16); sc.position.y = sc.home.y + f.rise; sc.rotation.x = clamp(-(f.z - FEET['f' + c][1]) * 1.15, -.5, .5) * (1 - S) - stretch * .5 + A * .15; const a = cx + sc.rotation.x, r0 = turn(sc.position.y, sc.home.z, cx), r1 = turn(b['fu' + c].home.y, b['fu' + c].home.z, a), root = [ch[0] + r0[0] + r1[0], ch[1] + r0[1] + r1[1], a];
      if (!s.grounded) { const e = 1 - exp(-dt * 13); f.z += (root[1] + (vy > 0 ? .02 : .19) + .05 * vy - f.z) * e; f.y += (root[0] - .3 + .1 * vy - .04 - f.y) * e; f.x += (FEET['f' + c][0] * .8 - f.x) * e; f.tilt += (.7 + .5 * vy - f.tilt) * e; }
      let y = .04 + f.y + sin(PI * S) * .02, z = lerp(f.z, .13 + (c === 'L' ? .012 : -.012), S), pitch = f.tilt, x = lerp(f.x, FEET['f' + c][0] * .8, max(S, Z)); z += stretch * .3; if (Z > .01) { z = lerp(z, root[1] + .19, Z); pitch = lerp(pitch, -1.42, Z); y = lerp(y, .03, Z); }
      const up = c === 'R' ? groom : tap; if (up > 0) { const n = sin(t * 7.5) * groom; y = lerp(y, c === 'R' ? .60 + n * .025 : .36, up); z = lerp(z, c === 'R' ? .43 + n * .015 : root[1] + .3, up); pitch = lerp(pitch, c === 'R' ? 1.9 : -.7, up); }
      legs.push({ f, names: ['fu' + c, 'fl' + c, 'fp' + c, 'ft' + c], D: FRONT, root, x, y, z, pitch, side: c === 'R' ? .25 * up : 0, rest: REST['ft' + c], free: up > .1 || Z > .1, toe: -clamp(pitch, -.6, .55) * (1 - Z) * (f.y > .004 || A > .5 || up > .1 ? -.3 : 1) });
      // hind leg
      f = F['h' + c]; const h0 = turn(b['hu' + c].home.y, b['hu' + c].home.z, hx), hr = [hp[0] + h0[0], hp[1] + h0[1], hx], fold = max(S, Z); if (!s.grounded) { const e = 1 - exp(-dt * 12); f.z += (hr[1] + (vy > 0 ? -.26 : .04) - f.z) * e; f.y += (hr[0] - .43 + .1 * abs(vy) - .042 - f.y) * e; f.x += (FEET['h' + c][0] * .8 - f.x) * e; f.tilt += ((vy > 0 ? .7 : -.1) - f.tilt) * e; }
      y = .042 + f.y + sin(PI * S) * .03; z = lerp(f.z, -.13 - .085 * Z, fold) - stretch * .06; pitch = lerp(f.tilt, -1.17 - .23 * Z, fold);
      legs.push({ f, names: ['hu' + c, 'hl' + c, 'hp' + c, 'ht' + c], D: HIND, root: hr, x: lerp(f.x, FEET['h' + c][0], fold), y, z, pitch, side: 0, out: (c === 'L' ? 1 : -1) * (.3 * fold + .1 * Z), rest: REST['ht' + c], free: fold > .1, toe: (f.y > .004 || A > .5 ? .35 : -1) * clamp(pitch, -1.2, .7) });
    }
    // Solve each limb, look where the paw really ended up once the body's sway and roll are in, and solve again for the difference
    const pose = l => { const n = l.names; this.limb(n, l.D, l.root, l.y + l.f.ey, l.z + l.f.ez, l.pitch); l.far = this.far; const u = b[n[0]].rotation, r = u.x + l.root[2], drop = (l.y - l.root[0]) * cos(r) + (l.z - l.root[1]) * sin(r); u.z = clamp(atan2(l.x + l.f.ex - l.rest[0], max(.15, -drop)), -.45, .45) + l.side; u.y = l.out || 0; b[n[3]].rotation.x = l.toe; };
    legs.forEach(pose); this.mesh.updateWorldMatrix(true, false); hip.updateMatrixWorld(true); inv.copy(this.mesh.matrixWorld).invert(); for (const l of legs) { const f = l.f; if (l.free || !s.grounded) { f.ex = f.ey = f.ez = 0; continue; } if (l.far) { f.ex *= .7; f.ey *= .7; f.ez *= .7; continue; } at.setFromMatrixPosition(b[l.names[3]].matrixWorld).applyMatrix4(inv); f.ex = clamp(f.ex + l.x - at.x, -.12, .12); f.ey = clamp(f.ey + l.y - at.y, -.08, .08); f.ez = clamp(f.ez + l.z - at.z, -.12, .12); } legs.forEach(pose);

    // head: the eyes go first, the head follows, and with nothing to watch the cat looks here and there in small quick turns
    const W = s.gaze && !groom && nod < .1 && !glance && sniff < .3 ? s.gaze : null; if ((this.wait -= dt) < 0) { this.wait = .9 + Math.random() * 2.8; this.wander = Math.random() < .35 ? 0 : (Math.random() - .5) * 1.5; } const wy = glance ? glance * 1.12 : W ? clamp(W[0], -1.15, 1.15) : this.wander * (1 - g) * (1 - groom) * (1 - nod), wx = W ? clamp(W[1], -.5, .55) : 0, rate = lerp(4.5, 13, W ? this.alert : .3);
    this.gazeY = mix(this.gazeY, wy, rate); this.gazeX = mix(this.gazeX, wx, rate); this.look = mix(this.look, s.meow ? 1 : 0, 14); this.eye.look.value.set(clamp((wy - this.gazeY) * .5, -.26, .26), clamp((wx - this.gazeX) * .5, -.2, .2)); const nose = sin(t * 13) * .03 * sniff;
    const down = lerp(.24 * (1 - tr), .32, ga) * g + hunt * .34 + sniff * .95 + low * .1; // a walking cat carries its head low and level
    b.neck.rotation.set(down - S * .02 - cx * .55 + nod * .3 - (Z - nod) * .12 - stretch * .1 + breathe - dipF * .25 - this.alert * .1 * (1 - g), this.turn * .34 + this.gazeY * .45, -shake * .1); b.head.rotation.set(-down * (.8 - sniff * .35) - cx * .4 - this.look * .35 + s1 * .012 * g + nod * .1 - yawn * .34 + groom * (.42 + sin(t * 7.5) * .07) - this.gazeX * .85 + tap * .15 + nose, this.turn * .3 + this.gazeY * .6 - groom * .3, this.gazeY * -.06 + sin(t * .31) * .03 * (1 - g) + groom * .16 + shake * .24);
    this.mouth.visible = yawn > .02 || this.look > .05; this.mouth.scale.set(.75, .2 + max(yawn, this.look * .5) * 1.1, .7); this.eye.open.value = mix(this.eye.open.value, min(1, this.night * .75 + this.alert * .35 + hunt * .3), 3);
    // tail: six joints on springs. The pose pulls, turning and stopping swing it, and the tip always arrives last
    const lift = .55 * tr * (1 - ga) * g + .25 * (1 - g) * (1 - S) * (1 - Z) - hunt * .3, up = [.3, .15, .35, .25, .2, .15], n = max(1, Math.ceil(dt / .017)), h = dt / n, sway = (.03 + .05 * (1 - S)) * (1 - Z) * (1 + is('tail') * 2.6), twitch = max(hunt, this.alert * .5) * (sin(t * 6.3) > .1 ? sin(t * 9) : 0);
    for (let j = 0; j < n; j++) this.tail.forEach((q, i) => {
      const px = (i === 0 ? S * 1.3 : S * [0, .3, .12, -.28, -.42, -.2][i]) + up[i] * (lift * 1.5 + ga * g * .5) + (i === 0 ? A * .35 : 0) - A * vy * .16 - lean * .8 + sin(t * .8 - i * .6) * .04 * (1 - S) + Z * [-.12, .3, .3, -.12, -.49, 0][i], py = sin(t * (.9 + g * 2.6) - i * .55) * sway * (1 + i * .35) + (i > 2 ? twitch * .16 * (i - 2) : 0) - this.spin * .05 - this.turn * .06 * g + (S + Z) * (i ? .44 : .15), before = this.tail[i - 1];
      const K = TAIL[i], C = 1.05 * Math.sqrt(K); q[1] += ((px - q[0]) * K - q[1] * C - (before ? before[1] * 1.6 : 0)) * h; q[0] += q[1] * h; q[3] += ((py - q[2]) * K - q[3] * C - (before ? before[3] * 1.6 : 0)) * h; q[2] += q[3] * h; q[0] = clamp(q[0], -1.3, 1.5); q[2] = clamp(q[2], -.8, .8);
    }); this.tail.forEach((q, i) => b['t' + i].rotation.set(q[0], q[2], 0));
    this.blink -= dt; if (this.blink < 0) this.blink = 2 + Math.random() * 5; const slow = sin(PI * is('slow') * .5); this.eye.lid.value = clamp(max(this.blink < .14 ? sin(this.blink / .14 * PI) : 0, this.look * .45, yawn * .95, groom * .85, slow, nod, .24 + ga * g * .1 + S * .06 - this.alert * .18), 0, 1);
    // ears: they turn to a sound before the head does, each on its own, and lie back at a gallop
    this.ears.forEach((e, i) => { const x = i ? -1 : 1; if ((this.flick[i] -= dt) < -(3 + i * 2.7 + this.t % 3)) this.flick[i] = .16; const tw = this.flick[i] > 0 ? sin(this.flick[i] / .16 * PI) : 0, to = W ? wy : this.wander * .6; e.want = mix(e.want ?? 0, to, 18); e.rotation.x = -.12 - ga * .4 * g + this.alert * .1 + hunt * .12 + tw * .28 - yawn * .4 + shake * .3; e.rotation.y = .5 * x + is('ear') * sin(t * 34) * .35 * i + e.want * .34 - this.gazeY * .1 - ga * .4 * x * g - tw * .3 * x; });
    const wind = min(1, s.speed / 9 + A * .6 + (s.wind || 0)); this.tails.forEach((q, i) => { q.rotation.set(-.62 - wind * -1.0 + sin(t * (3 + wind * 9) + i) * (.05 + wind * .14), 0, (i ? -.2 : .24) + sin(t * 2.3 + i * 2) * .05 + shake * .3 - this.spin * .06); });
  }
}
