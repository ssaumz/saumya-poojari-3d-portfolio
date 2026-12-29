import * as THREE from './three.js';
import { STOPS, CERTS } from './data.js';
import { Builder, lerp, clamp, rng, halos, smooth, LIGHT, STREET as STREET_ } from './kit.js';
import { Wheels } from './vehicles.js';
import { Cat } from './cat.js';
import { makePlane } from './plane.js';
import { breath, pace } from './pace.js';
import { growCat, dismiss } from './prep.js';
import { People } from './people.js';
import { drive } from './route.js';
import { Crowd } from './crowd.js';
import { Birds, Rats } from './wild.js';
import { buildOverview, PLACES } from './overview.js';
import { loadTextures, pictures, U } from './materials.js';
import { Pipeline } from './pipeline.js';
import { Passage, pose } from './passage.js';
import { quality, TARGET } from './quality.js';
import { sound } from './sound.js';
import { $, card, placeCard, passport, certificate, toast, unavailable, progress } from './ui.js';

const canvas = $('#scene'), calm = matchMedia('(prefers-reduced-motion:reduce)').matches, touch = matchMedia('(pointer:coarse)').matches, frames = n => new Promise(r => { const f = () => (n-- ? requestAnimationFrame(f) : r()); f(); }), wait = ms => new Promise(r => setTimeout(r, ms));
let renderer; try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); } catch { unavailable(); throw new Error('WebGL is not available'); }
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); unavailable('The 3D view stopped.', true); });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; const pipe = new Pipeline(renderer), pmrem = new THREE.PMREMGenerator(renderer); renderer.shadowMap.enabled = true; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.debug.checkShaderErrors = import.meta.env.DEV; renderer.localClippingEnabled = true;

const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, .1, 3600), fog = new THREE.Fog('#fff', 50, 260); scene.fog = fog; scene.background = new THREE.Color('#1c1d1e'); pipe.touch = touch; const passage = new Passage(pipe, camera, calm);
const hemi = new THREE.HemisphereLight(), key = new THREE.DirectionalLight(), fill = new THREE.PointLight('#fff2e4', 1.6, 6, 1.7); scene.add(hemi, key, key.target, fill); hemi.layers.enable(1); key.layers.enable(1);
key.castShadow = true;  Object.assign(key.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 110 }); key.shadow.bias = -.0006; key.shadow.normalBias = .05;
const CAT = .58; let cat; // grown in the background, see boot

// ── state ───────────────────────────────────────────────────
const S = { mode: 'world', px: 0, py: 0, world: null, worlds: {}, t: 0, near: null, open: null, yaw: 0, pitch: .3, dist: 4.1, shift: 0, shots: 0, idle: 0 };
const c = { p: new THREE.Vector3(), v: new THREE.Vector3(), yaw: 0, speed: 0, real: 0, spin: 0, load: 0, turn: 0, grounded: true, meow: 0, sit: false, was: null };
let seen = new Set(); try { seen = new Set(JSON.parse(localStorage.getItem('cat-stamps') || '[]').filter(i => STOPS.some(s => s.id === i))); } catch { /* private mode */ }
const save = () => { try { localStorage.setItem('cat-stamps', JSON.stringify([...seen])); } catch { /* private mode */ } $('#count').textContent = `${seen.size}/${STOPS.length}`; };
const shared = { tex: {} };

// ── per-world extras: markers, fish, animals ────────────────
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), m1 = new THREE.Matrix4(), q1 = new THREE.Quaternion(), e1 = new THREE.Euler(), s1 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
let jet; const ringG = new THREE.RingGeometry(1.0, 1.06, 56).rotateX(-Math.PI / 2), beamG = new THREE.CylinderGeometry(1.05, 1.05, 2, 32, 1, true);
{ const p = beamG.attributes.position, col = []; for (let i = 0; i < p.count; i++) { const k = p.getY(i) < 0 ? .1 : 0; col.push(k, k, k); } beamG.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); }
const pawG = (() => { const b = new Builder(); b.kind = 'glow'; b.ball(0, 0, 0, .3, '#fff', { sy: .82, sz: .4 }); for (const [x, y] of [[-.34, .26], [-.13, .44], [.13, .44], [.34, .26]]) b.ball(x, y, 0, .12, '#fff', { sy: 1.25, sz: .8 }); const g = b.build(); return g.glow.geometry; })();
const fishG = (() => { const s = new THREE.Shape(); s.moveTo(.34, 0); s.quadraticCurveTo(.12, .2, -.16, .03); s.lineTo(-.36, .17); s.lineTo(-.3, 0); s.lineTo(-.36, -.17); s.lineTo(-.16, -.03); s.quadraticCurveTo(.12, -.2, .34, 0); return new THREE.ExtrudeGeometry(s, { depth: .06, bevelEnabled: true, bevelSize: .025, bevelThickness: .03, bevelSegments: 2, curveSegments: 10 }); })();
const KEEP = new Set([ringG, beamG, pawG, fishG]); // the markers are the same in every city
function dress(w) {
  w.ground ||= (s, d) => w.road.height(s, d);
  w.stops = STOPS.filter(s => s.world === w.id); w.marks = w.stops.map(st => {
    const side = st.side || 1, d = w.markD[side > 0 ? 1 : 0], [x, z] = w.path.pos(st.s, d), g = new THREE.Group(); g.position.set(x, .2, z); const mat = new THREE.MeshBasicMaterial({ color: '#ffb02e' });
    const beam = new THREE.Mesh(beamG, new THREE.MeshBasicMaterial({ color: '#ffb02e', transparent: true, vertexColors: true, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false, fog: false })); beam.position.y = .7; beam.scale.y = .7; const paw = new THREE.Mesh(pawG, mat); paw.position.y = 1.75; paw.scale.setScalar(.5); g.add(new THREE.Mesh(ringG, mat), beam, paw); w.root.add(g); return { st, g, paw, mat, beam, x, z };
  });
  const r = rng(9), F = []; for (let i = 0, a = w.sRange[0] + 9; a < w.sRange[1] - 6; i++, a += (w.sRange[1] - w.sRange[0]) / 17) { const at = v => (typeof v === 'function' ? v(a) : v), wd = w.wallD && i % 4 === 2 ? w.wallD(a) : 1, wall = wd < 0, [x, z] = w.path.pos(a, wall ? wd : at(w.fishD[i % 4]) + r()); F.push({ x, z, y: wall ? 1.35 : i % 5 === 4 ? 1.6 : .6, on: true }); }
  w.wheels = new Wheels(w.cars); w.root.add(w.wheels.group); w.mapHide.push(w.wheels.group);
  w.fish = F; w.fishM = new THREE.InstancedMesh(fishG, new THREE.MeshLambertMaterial({ color: '#ffc94d', emissive: '#c26a1a', emissiveIntensity: .75 }), F.length); w.fishM.frustumCulled = false; w.root.add(w.fishM);
  w.birds = new Birds(w.bird || 'pigeon', w.pigeons, w.path, w.ground); w.birdM = w.birds.mesh; w.root.add(w.birdM); w.rats = new Rats(w.rats || [], w.path, w.ground); w.root.add(w.rats.mesh); w.mapHide.push(w.rats.mesh);
  { // everyone on the street: the ones who stand, sit and sell come from the city files, the walkers are drawn from its outfits
    const q = rng(21), F = w.folk = new People(), seed = () => q(); for (const [x, y, z, ry, o, clip] of w.standing) F.add(o, x, y, z, ry, clip || ['stand', 'phone', 'talk', 'stand'][Math.floor(q() * 4)], .95 + q() * .09, q()); w.root.add(F.group); w.mapHide.push(F.group);
w.crowd_ = new Crowd(w, F, Math.round(w.crowd * (touch ? .6 : 1)), q); w.walk = w.crowd_.list; }
  for (const v of w.cars) if (v.rider) { v.rider.p = w.folk.add(v.rider.o, 0, -9, 0, 0, 'ride', .98, v.s % 1); }
  if (w.site) { w.dets = [...w.site.targets, [null, false]].map(([p, ok]) => { const b = new Builder(), k = ok ? '#4affb0' : '#ff5a6a', h = p ? 2 : .8, wd = p ? .95 : .95; b.kind = 'glow'; for (const x of [-1, 1]) for (const y of [-1, 1]) { b.box(x * wd / 2, y > 0 ? h / 2 - .26 : -h / 2, 0, .018, .26, .01, k); b.box(x * (wd / 2 - .13), y * h / 2, 0, .26, .018, .01, k); } b.sign(ok ? 'Helmet' : 'No helmet', 0, h / 2 + .04, 0, ok ? .8 : .72, .17, { bg: k, color: '#12221c', lit: 1 }); const g = b.build(); w.root.add(g); if (p) g.position.copy(p); return { g, me: !p }; }); }
  if (w.court) { const b = new THREE.Mesh(new THREE.SphereGeometry(.42, 24, 18), new THREE.MeshLambertMaterial({ color: '#f0772a' })); b.castShadow = true; const lm = new THREE.MeshLambertMaterial({ color: '#4a1f14' }); for (const [rx, ry] of [[0, 0], [Math.PI / 2, 0], [0, Math.PI / 2]]) { const l = new THREE.Mesh(new THREE.TorusGeometry(.42, .011, 6, 36), lm); l.rotation.set(rx, ry, 0); b.add(l); } b.position.copy(w.court.spot); w.root.add(b); w.ball = { m: b, v: new THREE.Vector3(), live: false, made: 0, rest: 0 }; }
  if (w.train) { const a = w.train.rotation.y, n = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)), P = [new THREE.Plane(n.clone(), 0), new THREE.Plane(n.clone().negate(), 0)]; P[0].constant = w.train.clip - n.dot(w.train.position); P[1].constant = w.train.clip + n.dot(w.train.position); w.train.traverse(o => { if (o.material) { const m = o.material.clone(); m.onBeforeCompile = o.material.onBeforeCompile; m.clippingPlanes = P; o.material = m; } }); }
}
// Each place has its own file, fetched when it is needed. ready() builds it in short steps and never two at a time.
const FILES = { mumbai: () => import('./mumbai.js'), jersey: () => import('./jersey.js'), newyork: () => import('./newyork.js') }, FLIGHT = () => import('./flight.js');
const LETTERS = { mumbai: [['40px "Yatra One"'], ['40px "Yatra One"', 'मु']], jersey: [['600 40px "Jost"']], newyork: [['600 40px "Jost"'], ['40px "Abril Fatface"']] }; // the lettering on its signs
const letters = list => Promise.race([Promise.all([...list, ['700 20px "Mukta"'], ['600 20px "Mukta"']].map(([f, s = 'Aa']) => document.fonts.load(f, s))), wait(3000)]).catch(() => {});
const build = { mumbai: f => f.buildMumbai, jersey: f => f.buildJersey, newyork: f => f.buildNewYork };
const make = {
  world: async () => buildOverview(), flight: async () => (await FLIGHT()).buildFlight(), newark: async () => { const [f] = await Promise.all([FLIGHT(), letters(LETTERS.jersey)]); return f.buildNewark(); }, tunnel: async () => { const [f] = await Promise.all([FLIGHT(), letters(LETTERS.jersey)]); return f.buildTunnel(); },
  ...Object.fromEntries(Object.keys(FILES).map(id => [id, async () => { const [f] = await Promise.all([FILES[id](), letters(LETTERS[id]), certs()]), w = await build[id](f)({ ...shared, cat }); await breath(); dress(w); await breath(); return w; }])),
};
// The certificates on the platform wall: blank until the cat is a short walk away, then decoded in the background and shown one by one
const certs = () => (shared.tex.certs ||= CERTS.map(q => { const t = new THREE.Texture(); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.userData.src = q.img; return t; }));
let pinned = false; async function pin() { if (pinned) return; pinned = true; for (const t of shared.tex.certs) try { let i; const b = await (await fetch(t.userData.src)).blob(); try { i = await createImageBitmap(b, { imageOrientation: 'flipY' }); t.flipY = false; } catch { i = new Image(); i.src = URL.createObjectURL(b); await i.decode(); } t.image = i; t.needsUpdate = true; renderer.initTexture(t); await wait(120); } catch { /* that one stays blank */ } }
// Pictures go to the graphics card while the city is loading, not when they first come into view
async function upload(root) { const T = new Set(); root.traverse(o => { for (const m of [].concat(o.material || [])) for (const t of [m.map, m.emissiveMap]) if (t?.image && !t.isRenderTargetTexture) T.add(t); }); for (const t of T) { renderer.initTexture(t); await breath(); } }
let line = Promise.resolve(); const soon = {}, inLine = job => { const p = line.then(job); line = p.catch(() => {}); return p; };
function ready(id) {
  if (S.worlds[id]) return Promise.resolve(S.worlds[id]);
  return (soon[id] ||= inLine(async () => { try { if (id !== 'world') await pictures(); const w = await make[id](); if (!w.envT) sunlight(w); if (!scene.environment) scene.environment = w.envT; await precompile(w.root, STREET(id)); await upload(w.root); return (S.worlds[id] = w); } finally { delete soon[id]; } }));
}
// Shaders are prepared before a place is shown, in the background where the browser can
async function precompile(root, street = false) { const was = renderer.getRenderTarget(), f = fill.visible; renderer.setRenderTarget(pipe.rt); fill.visible = street; try { const p = renderer.compileAsync(root, camera, scene); renderer.setRenderTarget(was); fill.visible = f; await Promise.race([p, wait(4000)]); } catch { renderer.setRenderTarget(was); fill.visible = f; } }
const STREET = id => id === 'mumbai' || id === 'jersey' || id === 'newyork';
// Scenes that play once are freed as soon as they are over. A phone also lets go of a city once the cat has left it for another
const ONCE = new Set(['flight', 'newark', 'tunnel']), spare = id => { if (touch && id !== 'world') for (const k of Object.keys(S.worlds)) if (STREET(k) && k !== id && k !== S.world?.id && !soon[k]) release(k); };
function release(id) { const w = S.worlds[id]; delete S.worlds[id]; w.root.traverse(o => { if (o === jet || o.parent === jet) return; if (!KEEP.has(o.geometry)) { const g = o.geometry; g?.dispose(); (g?.light || g?.full)?.dispose(); } for (const m of [].concat(o.material || [])) if (m.map?.isCanvasTexture) { m.map.dispose(); m.dispose(); } o.dispose?.(); }); w.envT?.dispose(); }
const HEARD = { mumbai: 'mumbai', jersey: 'us', newyork: 'us' }; // whose city sounds play on each street. The other scenes only have the music
function enter(id) {
  if (S.world) { S.world.leave?.(); S.world.root.removeFromParent(); if (ONCE.has(S.world.id) && id !== S.world.id) release(S.world.id); } const w = S.worlds[id]; S.world = w; scene.add(w.root); w.enter?.();
  { const q = w.shadow || 26, k = key.shadow.camera; Object.assign(k, { left: -q, right: q, top: q, bottom: -q, far: w.shadow ? 1200 : 110 }); k.updateProjectionMatrix(); key.shadow.normalBias = w.shadow ? .5 : .05; key.shadow.bias = w.shadow ? -.0012 : -.0006; S.fresh = true; S.live = !w.shadow; quality.rest(); }
  fog.color.set(w.fog[0]); fog.near = w.fog[1]; fog.far = w.fog[2]; hemi.color.set(w.hemi[0]); hemi.groundColor.set(w.hemi[1]); hemi.intensity = w.hemi[2]; key.color.set(w.key[0]); key.intensity = w.key[1]; key.dir = new THREE.Vector3(...w.key[2]).normalize();
  document.body.dataset.city = id; sound.arrive(S.trip ? null : HEARD[id]); cat.reset(); c.was = null; cat.scarf(id === 'jersey' || id === 'newyork' || id === 'tunnel' ? '#d4213d' : '#ffb02e'); cat.group.scale.setScalar(CAT); cat.night = w.night ?? .5; cat.act = null; cat.still = 0; light(w); cat.group.rotation.set(0, 0, 0); cat.group.visible = true; fill.visible = STREET(id); if (STREET(id)) place(...w.start); $('#chapter').textContent = { tunnel: 'Under the Hudson' }[id] || w.name;
}
function sunlight(w) { // reflections come from the world's own sky
  const e = new THREE.Scene(), k = w.sky.clone(); k.position.set(0, 0, 0); e.add(k); const g = new THREE.Mesh(new THREE.CircleGeometry(300, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(w.hemi[1]).multiplyScalar(.45) })); g.position.y = -14; e.add(g); w.envT = pmrem.fromScene(e, .02, .1, 900).texture;
}
// Once the street stands, glass, cars and wet ground reflect that street as well: it is photographed once, all round, from the middle of the road
function reflect(w) {
  if (w.street) return; w.street = true; const [x, z] = w.path.pos(w.path.locate(c.p.x, c.p.z)[0], 0), old = w.envT, show = [cat.group, fill].map(o => [o, o.visible]); for (const [o] of show) o.visible = false;
  w.envT = pmrem.fromScene(scene, .012, .3, 900, { size: touch ? 128 : 256, position: new THREE.Vector3(x, 3.4, z) }).texture; scene.environment = w.envT; old.dispose(); for (const [o, v] of show) o.visible = v;
}
function light(w) {
  scene.environment = w.envT; scene.environmentIntensity = w.env ?? .7; U.night.value = w.night ?? .5; U.wetness.value = w.wet ?? 0; U.grime.value = w.grime ?? .3; pipe.exposure = w.exposure ?? 1.05; pipe.warm.set(w.warm || '#fff'); pipe.shafts = w.shafts ?? .5;
  U.sun.value.copy(w.sky.u.sun.value); U.sunC.value.copy(w.sky.u.sunC.value).multiplyScalar(w.haze ?? .5);
}
function place(s, d, yaw) { const w = S.world, [x, z] = w.path.pos(s, d); c.p.set(x, w.ground(s, d), z); c.v.set(0, 0, 0); c.yaw = yaw ?? w.path.heading(s); c.speed = c.real = c.spin = c.load = 0; c.was = null; cat.reset(); c.grounded = true; S.yaw = w.path.heading(s); S.pitch = .3; S.snap = true; }

// ── input ───────────────────────────────────────────────────
const keys = {}, stick = { x: 0, y: 0 }, input = { x: 0, y: 0, run: false };
const KEY = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ShiftLeft: 'run', ShiftRight: 'run' };
const modal = () => document.querySelector('dialog[open]');
addEventListener('keydown', e => {
  if (modal() || S.mode === 'fade') return; if (S.mode === 'cine') { if (e.code === 'Space' || e.code === 'Escape' || e.code === 'Enter') skip(); return; } if (S.mode === 'world') { if (e.code === 'Escape') focusPlace(null); return; } if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (KEY[e.code]) { if (S.open && KEY[e.code] !== 'run') { if (e.code.startsWith('Arrow') && $('#card').contains(document.activeElement)) return; close(); } keys[KEY[e.code]] = true; if (e.code.startsWith('Arrow')) e.preventDefault(); }
  else if (e.repeat) return; else if (e.code === 'Space') { if (document.activeElement?.closest?.('button,a')) return; e.preventDefault(); jump(); } else if (e.code === 'KeyE' || (e.code === 'Enter' && !document.activeElement?.closest?.('button,a'))) S.open ? close() : act(); else if (e.code === 'KeyM') meow(); else if (e.code === 'KeyP') show('passport'); else if (e.code === 'Escape' && S.open) close();
});
addEventListener('keyup', e => { if (KEY[e.code]) keys[KEY[e.code]] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
let drag = null, pinch = 0; const fingers = new Map(), spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
canvas.addEventListener('pointerdown', e => { document.activeElement?.blur?.(); if (S.mode === 'cine') return skip(); if (S.mode === 'world') return; fingers.set(e.pointerId, [e.clientX, e.clientY]); if (fingers.size === 2) { pinch = spread(); drag = null; canvas.setPointerCapture(e.pointerId); return; } drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); });
addEventListener('pointermove', e => { S.px = e.clientX / innerWidth * 2 - 1; S.py = 1 - e.clientY / innerHeight * 2; }); canvas.addEventListener('pointermove', e => { if (fingers.has(e.pointerId)) fingers.set(e.pointerId, [e.clientX, e.clientY]); if (pinch && fingers.size === 2) { const q = spread(); S.dist = clamp(S.dist * pinch / Math.max(20, q), 2.4, 10); pinch = q; return; } if (!drag || drag.id !== e.pointerId) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; S.yaw -= dx * .0052; S.pitch = clamp(S.pitch + dy * .004, -.05, 1.15); S.free = 1.6; });
const undrag = e => { fingers.delete(e.pointerId); if (fingers.size < 2) pinch = 0; drag = null; }; canvas.addEventListener('pointerup', undrag); canvas.addEventListener('pointercancel', undrag); canvas.addEventListener('wheel', e => { S.dist = clamp(S.dist + e.deltaY * .006, 2.4, 10); }, { passive: true });
const sk = $('#stick'); let sid = null; const move = e => { const r = sk.getBoundingClientRect(), x = (e.clientX - r.left - r.width / 2) / 48, y = (e.clientY - r.top - r.height / 2) / 48, l = Math.max(1, Math.hypot(x, y)); stick.x = x / l; stick.y = -y / l; sk.firstElementChild.style.transform = `translate(${stick.x * 40}px,${-stick.y * 40}px)`; if (S.open && Math.hypot(stick.x, stick.y) > .5) close(); };
sk.addEventListener('pointerdown', e => { sid = e.pointerId; sk.setPointerCapture(sid); move(e); }); sk.addEventListener('pointermove', e => e.pointerId === sid && move(e)); for (const n of ['pointerup', 'pointercancel']) sk.addEventListener(n, () => { sid = null; stick.x = stick.y = 0; sk.firstElementChild.style.transform = ''; });
function readInput() { let x = (keys.r ? 1 : 0) - (keys.l ? 1 : 0) + stick.x, y = (keys.u ? 1 : 0) - (keys.d ? 1 : 0) + stick.y; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } input.x = x; input.y = y; input.run = keys.run || Math.hypot(stick.x, stick.y) > .97; }
function jump() { if (S.mode === 'play' && !S.open && c.grounded && !c.load) c.load = .085; } // the cat sinks onto its hind legs for a moment before it leaps
function leap(v) { c.v.y = v; c.grounded = false; c.load = 0; }
function meow() { c.meow = .7; sound.meow(); }
function act() { if (S.mode !== 'play') return; if (S.near === 'ball') shoot(); else if (S.near) { cat.tap(); open(S.near.st); } }

// ── stops ───────────────────────────────────────────────────
const after = st => STOPS[STOPS.indexOf(st) + 1];
function open(st) {
  $('#help').hidden = true;
  const fresh = !seen.has(st.id); seen.add(st.id); save(); S.open = st; c.sit = true; S.shotT = 0; const nx = after(st); if (st.kind === 'gate' && !calm) setTimeout(() => { ready('flight'); ready('newark'); }, 700); if (st.kind === 'path') setTimeout(() => ready('tunnel'), 700); card(st, fresh, st.kind === 'gate' || st.kind === 'path' || !nx ? null : nx.stamp); $('#prompt').hidden = true; $('#touch').hidden = true;
  if (S.world.win && st.id === 'contact') { c.p.copy(S.world.win.pos); c.v.set(0, 0, 0); c.yaw = S.world.win.ry + Math.PI; c.speed = 0; c.was = null; cat.reset(); }
}
function close() { if (!S.open) return; S.free = 0; S.open = null; c.sit = false; $('#card').hidden = true; $('#touch').hidden = !touch || S.mode !== 'play'; document.activeElement?.blur?.();  }
async function go(id) {
  const st = STOPS.find(s => s.id === id), w = S.worlds[st.world], side = st.side || 1, stand = () => { place(st.s - 1.5, S.world.goD[side > 0 ? 1 : 0]); c.yaw = S.world.path.face(st.s, side) + Math.PI; S.yaw = S.world.path.heading(st.s); };
  if (S.world !== w || !w) { close(); focusPlace(null); started(); await through(st.world, st.place, { mumbai: 'Mumbai', jersey: 'New Jersey', newyork: 'New York' }[st.world], 'Next stop', { s: st.s, set: stand }); await wait(calm ? 0 : 700); if (S.mode === 'play') open(st); return; }
  passage.freeze(); close(); started(); stand(); open(st); await frames(2); passage.melt(.8); // a jump along the same street melts from one place into the other
}
// ── from one scene to the next ──────────────────────────────
const LIGHT_OF = { mumbai: '#e6ac7c', jersey: '#bd8f94', newyork: '#4a4652', world: '#dba08c', tunnel: '#0b0b0d' };
// The view from above a street, just behind where the cat will stand. The map and the city share it, so the dive from one ends where the other begins
const above = (id, s, y = 34, back = 30, mat) => { const P = STREET_[id], [x, z] = P.pos(s - back, -2), [a, b] = P.pos(s + back * 1.1, 1); return pose([x, y, z], [a, 3, b], mat); };
// set: puts the cat where it should be. s: how far along the street that is
async function through(id, text, route, from = 'Boarding pass', { s = 20, set } = {}) {
  const was = S.world, f = $('#fade'), air = id === 'world' || was.id === 'world' || (STREET(id) && STREET(was.id)); S.mode = 'fade'; uiFor(); f.dataset.city = id; $('#fText').textContent = text; $('#fRoute').textContent = route; $('#fFrom').textContent = from; f.classList.add('on', 'glide'); $('#title').classList.add('gone');
  if (was.id === 'world') passage.move('out', 1.9, above(id, s, 34, 30, was.at[id]), 2.6); else if (STREET(was.id)) passage.move('out', 1.5, air ? above(was.id, -c.p.z) : C => ({ p: C.position.clone().addScaledVector(C.getWorldDirection(new THREE.Vector3()), 4.5), q: C.quaternion.clone() }));
  let there = !!S.worlds[id] && (id !== 'world' || S.worlds[id].has.jersey); const b = pace.budget; pace.budget = 8; ready(id).then(() => (there = id !== 'world' || there)).catch(() => {}); // the next place goes up while the camera is on its way
  await wait(calm ? 50 : was.id === 'world' ? 1250 : 850); pace.budget = b; await passage.veil(there ? (air ? .55 : .9) : 1, calm ? .2 : .55, was.id === 'tunnel' ? '#ffe6c8' : LIGHT_OF[id]);
  if (!there) await passage.veil(1, .1); try { await quickly(id); } catch (e) { console.error(e); S.mode = STREET(was.id) ? 'play' : was.id === 'world' ? 'world' : 'flight'; passage.trip = null; passage.veil(0, .6); f.classList.remove('on'); uiFor(); toast('That place couldn’t load. Please try again.'); throw e; }
  passage.freeze(); passage.trip = null; enter(id); spare(id); set?.(); S.mode = STREET(id) ? 'play' : id === 'world' ? 'world' : 'flight'; await warm(); await wait(calm ? 50 : 120);
  passage.veil(0, 0); if (STREET(id)) passage.move('in', 2.3, air ? above(id, s) : above(id, -c.p.z, 11, 12)); else if (id === 'world' && STREET(was.id)) passage.move('in', 2.6, above(was.id, -c.p.z, 34, 30, S.world.at[was.id]), 1.2); passage.melt(air ? 1.1 : .9); quality.rest(); uiFor(); setTimeout(() => { if (S.mode !== 'fade') f.classList.remove('on'); }, calm ? 200 : 900);
}
// Behind a full haze nothing moves, so the building may take bigger steps
async function quickly(id) { if (S.worlds[id] && id !== 'world') return; const f = pace.frame, b = pace.budget; pace.frame = false; pace.budget = 24; $('#fade').classList.add('busy'); try { const w = await ready(id); if (id === 'world') await charts(w); } finally { pace.frame = f; pace.budget = b; $('#fade').classList.remove('busy'); } }
// Someone pressed Start before there was anything to see: the ticket waits with them
async function first(id, text, route, from, set) { S.mode = 'fade'; const f = $('#fade'); f.dataset.city = id; $('#fText').textContent = text; $('#fRoute').textContent = route; $('#fFrom').textContent = from; f.classList.add('on'); await quickly(id); enter(id); set?.(); await warm(); await wait(300); S.mode = 'play'; uiFor(); passage.move('in', 2.3, above(id, -c.p.z, 16, 18)); f.classList.remove('on'); }
async function warm() { S.snap = true; tick(1 / 60); const { sea } = S.world; if (sea?.mirror) { sea.mirror(true); camera.updateMatrixWorld(); for (let i = 0; i < 2; i++) sea.onBeforeRender(renderer, scene, camera); } /* so the mirror is ready before the coast comes into view */ await frames(2); if (STREET(S.world.id)) reflect(S.world); }
async function landed() { if (S.landing) return; S.landing = true; await through('newyork', 'Mind the gap. Manhattan is upstairs.', 'New York', 'World Trade Center'); S.landing = false; }
async function ride() { close(); await through('tunnel', 'Exchange Place to World Trade Center.', 'PATH', 'All aboard', { set: () => S.world.reset() }); setTimeout(() => ready('newyork'), 1200); $('#pa').textContent = 'NJ'; $('#pb').textContent = 'NY'; }
// ── the flight: one continuous journey from Mumbai to Newark ──
const skip = () => { if (S.trip) S.trip.skip = true; if (S.cine) S.cine.t = S.cine.dur; };
const env = { fog, hemi, key, look: new THREE.Vector3() }, jetPlane = () => jet || (jet = makePlane({ gear: true }));
// Plays fn(t, dt) for dur seconds. `at` is how far along the whole trip this scene starts.
function scene_(dur, fn, own = true) {
  if (S.trip.skip) return Promise.resolve(); S.mode = 'cine'; uiFor(); cat.group.visible = false; if (own) S.world.root.add(jetPlane());
  return new Promise(done => { S.cine = { t: 0, dur, fn, done, own, at: S.trip.at }; });
}
async function cloudCut(id, dusk) { if (S.trip.skip) return; await passage.veil(1, .55, dusk ? '#5a5862' : '#e9c9c4'); await ready(id); passage.freeze(); enter(id); await frames(3); passage.veil(0, 0); passage.melt(1); }
// Where a scene changes its viewpoint, one shot melts into the next
const shots = w => { let was = 0; return (t, dt) => { if (w.cuts.some(q => was <= q && t > q && was)) passage.melt(.9, .03); was = t; w.update(t, dt, cat, camera, env, jet); }; };
const TRIP = 6.4 + 9.2 + 32 + 9 + 17; // seconds, for the route bar
async function fly() {
  close(); if (calm) { await through('jersey', 'Welcome to New Jersey. Mind the snow.', 'BOM → EWR', 'Arrivals'); return; }
  S.trip = { at: 0, skip: false }; $('#pa').textContent = 'BOM'; $('#pb').textContent = 'EWR';
  try { passage.melt(1); await taxi(); if (!S.trip.skip) passage.melt(.8, .03); await takeoff(); await cloudCut('flight'); spare('flight'); ready('newyork').then(() => ready('jersey')); if (!S.trip.skip) { const w = S.world; w.z = 0; await scene_(w.dur, shots(w), false); } await cloudCut('newyork', true); await arrive(); await cloudCut('newark', true); if (!S.trip.skip) { const w = S.world; await scene_(w.dur, shots(w)); } }
  finally { S.trip = null; } await through('jersey', 'Welcome to New Jersey. Mind the snow.', 'EWR', 'Arrivals');
}
// Out of the parking stand, round the corner and onto the runway
const taxi = () => { const [rx, rz] = S.world.runway, R = 9, straight = 17; c.p.set(rx - 20, 0, rz - 40); return scene_(6.4, t => {
  const u = t / 6.4, d = (u * .85 + .15 * u * u) * (straight + R * Math.PI / 2 + 3), a = clamp((d - straight) / R, 0, Math.PI / 2), out = Math.max(0, d - straight - R * Math.PI / 2);
  jet.position.set(d < straight ? rx - R - straight + d : rx - R + Math.sin(a) * R, 2.95 + Math.sin(t * 9) * .012, rz + R - (1 - Math.cos(a)) * R - out); jet.rotation.set(0, a - Math.PI / 2, 0);
  camera.position.set(rx + 11 - t * .5, 1.5 + t * .22, rz - 27 + t * 1.1); v2.copy(jet.position); v2.y += 1.2; v2.x += 2; camera.lookAt(v2); }); };
const takeoff = () => { const [rx, rz] = S.world.runway, z0 = rz - 3; return scene_(9.2, t => { const z = z0 - 1.2 * t - 2.7 * t * t, l = Math.max(0, t - 3.7), y = 2.95 + l * l * 1.35; jet.position.set(rx - l * l * .5, y, z); jet.rotation.set(Math.min(.24, l * .16), l * .045, Math.min(.2, l * .05)); if (t < 4.4) { camera.position.set(rx - 17 + t * .7, 1.7 + t * .12, rz - 32 - t * 4.5); v2.copy(jet.position); v2.y += 1.5; } else { const k = Math.min(1, (t - 4.4) / 2.2), e = k * k * (3 - 2 * k); v1.set(rx - 13.9, 2.2, rz - 51.8).lerp(v2.set(jet.position.x + 15, jet.position.y + 5.5, jet.position.z + 34), e); camera.position.copy(v1); v2.copy(jet.position); v2.x -= 7 * e; v2.y += 1.5; v2.z -= 14 * e; } camera.lookAt(v2); }); };
const arrive = () => { c.p.set(-60, 0, -150); return scene_(9, t => { const u = t / 9, z = -436 + u * 196, x = -66 - Math.sin(u * 2) * 8; jet.position.set(x, 74 - u * 30, z); jet.rotation.set(-.05, Math.PI - .05, -.08 * Math.sin(u * 3)); camera.position.set(x - 30 + u * 9, 90 - u * 36, z - 40 + u * 5); v2.set(x + 15, 48 - u * 14, z + 24); camera.lookAt(v2); }); };

// ── modes ───────────────────────────────────────────────────
function focusPlace(p) { const w = S.world; if (!w || w.id !== 'world') return; w.state.focus = p; $('#card').hidden = !p; $('#title').classList.toggle('gone', !!p); if (p) placeCard(p, seen); }
async function showWorld() { if (S.mode === 'fade' || S.mode === 'cine') return; if (S.world.id === 'world') return focusPlace(null); close(); if (STREET(S.world.id)) S.last = [S.world.id, c.s, c.d, -c.p.z]; await through('world', 'Pick a place, or just enjoy the view.', 'The map', 'World overview'); focusPlace(null); }
const REMEMBER = 'cat-place'; addEventListener('pagehide', () => { if (STREET(S.world?.id) && S.mode === 'play') S.last = [S.world.id, c.s, c.d, -c.p.z]; try { if (S.last) sessionStorage.setItem(REMEMBER, JSON.stringify(S.last)); } catch { /* private mode */ } });
try { const l = JSON.parse(sessionStorage.getItem(REMEMBER) || 'null'); if (l && STREET(l[0]) && isFinite(l[1]) && isFinite(l[2])) S.last = l; } catch { /* private mode */ }
async function play() { if (S.mode !== 'world') return; focusPlace(null); const l = S.last; started(); const at = [l ? l[0] : 'mumbai', l ? 'Right where you left off.' : 'Walk, run, jump, meow.', { jersey: 'New Jersey', newyork: 'New York' }[l?.[0]] || 'Mumbai', 'Play']; if (S.world) await through(...at, { s: l ? l[3] ?? l[1] : 0, set: l && (() => place(l[1], l[2])) }); else await first(...at, l && (() => place(l[1], l[2]))); help(); }
function uiFor() { const m = S.mode, f = m === 'flight', st = m === 'play'; $('#flight').hidden = !f && m !== 'cine'; $('#land').textContent = m === 'cine' ? 'Skip flight' : 'Skip ride'; $('#hud').hidden = m === 'cine'; if (!st) $('#help').hidden = true; $('#route').className = S.world.id === 'tunnel' ? 'train' : ''; $('#touch').hidden = !touch || !st; $('#prompt').hidden = true; $('#title').classList.toggle('gone', m !== 'world'); $('#title').inert = m !== 'world'; $('#pins').hidden = m !== 'world'; $('#cap').hidden = m !== 'world'; for (const b of document.querySelectorAll('[data-mode]')) b.setAttribute('aria-pressed', (b.dataset.mode === 'world') === (m === 'world')); }
let began = false; function started() { if (began) return; began = true; sound.start(); }
let helped = false; function help() { if (helped) return; helped = true; const h = $('#help'); h.hidden = false; h.innerHTML = touch ? 'Use the stick to walk, push it all the way to run. Drag to look around, pinch to zoom.' : '<kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> walk &nbsp; <kbd>Shift</kbd> run &nbsp; <kbd>Space</kbd> jump &nbsp; <kbd>E</kbd> open'; setTimeout(() => h.classList.add('gone'), 9000); setTimeout(() => (h.hidden = true), 10000); }

// ── basketball ──────────────────────────────────────────────
function shoot() { const b = S.world.ball, H = S.world.court.hoop, T = 1.15, G = 16; b.live = true; b.rest = 0; b.v.subVectors(H, b.m.position).divideScalar(T); b.v.y += .5 * G * T; b.aim = T; c.yaw = Math.atan2(H.x - c.p.x, H.z - c.p.z); if (c.grounded) leap(4.5); S.shots++; if (S.shots % 4 === 3) { b.v.x += (Math.random() - .5) * 1.4; b.v.z += .9; b.miss = true; } else b.miss = false; }
function ballStep(b, dt) {
  const w = S.world, m = b.m; if (b.live) {
    b.v.y -= 16 * dt; m.position.addScaledVector(b.v, dt); m.rotateX(-dt * 7);
    if (b.aim !== undefined && (b.aim -= dt) <= 0) { b.aim = undefined; if (b.miss) { toast('Off the rim! Captain’s orders: try again.'); b.v.set(-b.v.x * .4, 3, -b.v.z * .4); } else { b.made++; toast(b.made === 1 ? 'Swish! Still got it.' : `Swish! ${b.made} made.`); b.v.multiplyScalar(.12); b.v.y = -3; } }
    if (m.position.y < .6) { m.position.y = .6; if (Math.abs(b.v.y) > 1.2) { b.v.y = Math.abs(b.v.y) * .62; } else b.v.y = 0; b.v.x *= .8; b.v.z *= .8; if ((b.rest += dt) > .1 && b.v.length() < .8) { b.live = false; b.back = 0; } }
  } else if (b.back !== undefined) { v1.copy(w.court.spot).setY(.6); const d = m.position.distanceTo(v1); if (d < .06) b.back = undefined; else { m.position.lerp(v1, 1 - Math.exp(-dt * 1.7)); m.rotateX(dt * Math.min(6, d * 2)); } } else m.position.y = .6;
}

// ── cat physics ─────────────────────────────────────────────
const R = .22;
function physics(dt) {
  const w = S.world, still = S.open || S.mode !== 'play'; const mag = still ? 0 : Math.hypot(input.x, input.y), top = input.run ? 7.6 : 3.1; let want = mag * top;
  if (mag > .08) { const tgt = S.yaw + Math.atan2(-input.x, input.y), d = Math.atan2(Math.sin(tgt - c.yaw), Math.cos(tgt - c.yaw)); c.spin = lerp(c.spin, clamp(d * 11, -8.5, 8.5), 1 - Math.exp(-dt * 20)); want *= clamp(1.3 - Math.abs(d) * .55, .15, 1); /* a sharp turn is made on the spot */ S.idle = 0; } else { c.spin = lerp(c.spin, 0, 1 - Math.exp(-dt * 16)); S.idle += dt; } c.yaw += c.spin * dt; c.turn = clamp(c.spin * .14, -1, 1); if (c.load && (c.load -= dt) <= 0) leap(8.8);
  { const dv = (want - c.speed) * (1 - Math.exp(-dt * (want > c.speed ? 9 : 11))); c.speed += clamp(dv, -19 * dt, 10.5 * dt); } /* a body with weight: it gathers speed and brakes, it does not switch */ if (c.speed < .05) c.speed = 0;
  if (still && S.open) { c.speed = 0; } let nx = c.p.x + Math.sin(c.yaw) * c.speed * dt, nz = c.p.z + Math.cos(c.yaw) * c.speed * dt;
  let [s, d] = w.path.locate(nx, nz); const s0 = clamp(s, ...w.sRange); let d0 = clamp(d, w.dMin(s0), w.dMax(s0)); if (w.ground(s0, d0) > c.p.y + .35) d0 = w.path.locate(c.p.x, c.p.z)[1]; if (s0 !== s || d0 !== d) [nx, nz] = w.path.pos(s0, d0);
  let floor = w.ground(s0, d0);
  for (const o of w.colliders) {
    const dx = nx - o.x, dz = nz - o.z; if (Math.abs(dx) + Math.abs(dz) > o.w + o.d + 2) continue; const lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c, ox = o.w - Math.abs(lx), oz = o.d - Math.abs(lz);
    if (ox > -.12 && oz > -.12 && o.top <= c.p.y + .36) { floor = Math.max(floor, o.top); continue; }
    if (o.top > c.p.y + .36 && o.base < c.p.y + 1 && ox > -R && oz > -R) { let ax = lx, az = lz; if (ox < oz) ax = Math.sign(lx || 1) * (o.w + R); else az = Math.sign(lz || 1) * (o.d + R); nx = o.x + ax * o.c + az * o.s; nz = o.z - ax * o.s + az * o.c; }
  }
  for (const v of w.cars) { const dx = nx - v.g.position.x, dz = nz - v.g.position.z, a = v.g.rotation.y, lx = dx * Math.cos(a) - dz * Math.sin(a), lz = dx * Math.sin(a) + dz * Math.cos(a); if (Math.abs(lx) < 1.3 && Math.abs(lz) < v.L + .3 && c.p.y < 1.2) { const px = Math.sign(lx || 1) * 1.32; nx = v.g.position.x + px * Math.cos(a) + lz * Math.sin(a); nz = v.g.position.z - px * Math.sin(a) + lz * Math.cos(a); } }
  c.real = lerp(c.real, Math.hypot(nx - c.p.x, nz - c.p.z) / Math.max(dt, .001), 1 - Math.exp(-dt * 18)); // slower than c.speed when something is in the way
  c.p.x = nx; c.p.z = nz; if (c.grounded && floor < c.p.y - .3) c.grounded = false;
  if (c.grounded) c.p.y = lerp(c.p.y, floor, 1 - Math.exp(-dt * 22)); else { c.v.y -= 24 * dt; c.p.y += c.v.y * dt; if (c.p.y <= floor && c.v.y <= 0) { c.p.y = floor; c.v.y = 0; c.grounded = true; } }
  c.s = s0; c.d = d0;
}

function follow(dt) {
  const w = S.world, k = S.snap ? 1 : 0;
  if (S.open && S.mode !== 'fade') { // hold on the place while its card is open
    const st = S.open, narrow = innerWidth < 760 && innerHeight > innerWidth; if (st.id === 'contact') { const a = w.win.ry; v1.set(0, narrow ? 2.4 : 2.2, narrow ? 6.6 : 5.4).applyAxisAngle(UP, a).add(w.win.pos); v2.set(narrow ? 1.6 : 0, narrow ? .9 : 2.3, -9).applyAxisAngle(UP, a).add(w.win.pos); } else { const [x, z] = w.path.pos(st.s - 6.5, w.camD?.(st.s) ?? -4.6), [lx, lz] = w.path.pos(st.s + .4, 11); v1.set(x, 4.3, z); v2.set(lx, 3.7, lz); if (narrow) { const [nx, nz] = w.path.pos(st.s - 5, w.camD?.(st.s) > -4 ? -3.6 : -8.5); v1.set(nx, 5, nz); } }
    S.shotT = (S.shotT || 0) + dt; v1.x += Math.sin(S.shotT * .25) * .5 * (calm ? 0 : 1); const e = k || 1 - Math.exp(-dt * 2.6); camera.position.lerp(v1, e); S.aim.lerp(v2, e); camera.lookAt(S.aim); return;
  }
  S.free = Math.max(0, (S.free || 0) - dt); if (!S.free && c.speed > 1 && !drag && input.y > -.3) { const d = Math.atan2(Math.sin(c.yaw - S.yaw), Math.cos(c.yaw - S.yaw)); S.yaw += d * (1 - Math.exp(-dt * 1.5)); S.pitch = lerp(S.pitch, .3, 1 - Math.exp(-dt * .8)); }
  const D = S.dist * (innerWidth < 760 ? 1.15 : 1), cp = Math.cos(S.pitch); v2.copy(c.p); v2.y += .62; let f = 1; const dx = -Math.sin(S.yaw) * cp * D, dy = Math.sin(S.pitch) * D + .25, dz = -Math.cos(S.yaw) * cp * D;
  for (let i = 1; i <= 24 && f === 1; i++) { const q = i / 24, x = v2.x + dx * q, y = v2.y + dy * q, z = v2.z + dz * q; if (y < 9 && w.path.locate(x, z)[1] > Math.max(w.dMax(c.s), c.d) + .25) { f = (i - 1) / 24; break; } for (const o of w.colliders) { if (o.top < y || o.base > y || o.top - o.base < 1.9 || Math.max(o.w, o.d) < .7) continue; /* only walls and big things block the view */ const ax = x - o.x, az = z - o.z; if (Math.abs(ax * o.c - az * o.s) < o.w + .3 && Math.abs(ax * o.s + az * o.c) < o.d + .3) { f = (i - 1) / 24; break; } } }
  // with no room behind the cat, look down from above it instead
  S.f = k ? f : lerp(S.f ?? 1, f, 1 - Math.exp(-dt * (f < (S.f ?? 1) ? 16 : 3))); { const h = Math.max(.03, S.f), up = 1.45 * (1 - smooth(.08, .5, S.f)); v1.set(v2.x + dx * h, v2.y + dy * h + up, v2.z + dz * h);
    // a pole between the camera and the cat: slide sideways until the cat is clear of it
    const L = Math.hypot(dx, dz) * h, ux = dx * h / (L || 1), uz = dz * h / (L || 1); let side = 0; if (L > 1.5) for (const o of w.colliders) {
      const rx = o.x - v2.x, rz = o.z - v2.z, along = rx * ux + rz * uz; if (along < .45 || along > L + .4 || Math.max(o.w, o.d) >= .7 || o.top - v2.y < dy * h * along / L - .25) continue;
      const off = rx * -uz + rz * ux, need = Math.max(o.w, o.d) + .4; if (Math.abs(off) >= need) continue; const go = Math.abs(off) < .12 && S.side ? -Math.sign(S.side) : Math.sign(off || 1), m = q => clamp(-(need - q * off) * q * L / Math.min(along, L), -2.4, 2.4), q = m(go), at = w.path.locate(v1.x - uz * q, v1.z + ux * q)[1], pick = at > w.dMax(c.s) + .2 ? m(-go) : q; if (Math.abs(pick) > Math.abs(side)) side = pick;
    }
    S.side = k ? side : lerp(S.side || 0, side, 1 - Math.exp(-dt * 4)); v1.x -= uz * S.side; v1.z += ux * S.side; }
  // awnings: keep the camera low enough to see the cat beneath them
  { let low = v1.y; const X = v1.x - v2.x, Z = v1.z - v2.z; for (const o of w.canopies) { const ax = v2.x - o.x, az = v2.z - o.z; if (Math.abs(ax) + Math.abs(az) > 14) continue; let a = 0, b = 1; for (const [p, q, r] of [[ax * o.c - az * o.s, X * o.c - Z * o.s, o.w], [ax * o.s + az * o.c, X * o.s + Z * o.c, o.d]]) { if (Math.abs(q) < 1e-4) { if (Math.abs(p) > r) b = -1; continue; } const g = (-r - p) / q, h = (r - p) / q; a = Math.max(a, Math.min(g, h)); b = Math.min(b, Math.max(g, h)); } if (a >= b) continue; const at = t => v2.y + (v1.y - v2.y) * t; if (Math.max(at(a), at(b)) > o.base - .1 && Math.min(at(a), at(b)) < o.top + .15) low = Math.min(low, v2.y + (o.base - .2 - v2.y) / Math.max(b, .05)); } v1.y = low; }
  const e = k || 1 - Math.exp(-dt * 10); camera.position.lerp(v1, e); v2.y += .25; S.aim.lerp(v2, k || 1 - Math.exp(-dt * 13)); camera.lookAt(S.aim); S.snap = false;
}
S.aim = new THREE.Vector3();

function street(dt) {
  const w = S.world, t = S.t, G = w.id === 'jersey' ? '#46d3c4' : w.id === 'newyork' ? '#f2c14e' : '#ffb02e'; let near = null, best = 3.3;
  for (const m of w.marks) { const done = seen.has(m.st.id), d = Math.hypot(m.x - c.p.x, m.z - c.p.z); m.paw.position.y = 1.75 + Math.sin(t * 2 + m.x) * .08; m.paw.rotation.y = Math.atan2(camera.position.x - m.x, camera.position.z - m.z); m.mat.color.set(done ? '#e9dfc8' : G); m.beam.material.color.set(done ? '#8a7a58' : G); m.g.visible = S.open !== m.st && S.mode !== 'cine'; m.g.scale.setScalar(1 + Math.sin(t * 2.4) * .03); if (d < best) { best = d; near = m; } if (m.st.id === 'certs' && d < 90) pin(); }
  if (w.ball) { ballStep(w.ball, dt); if (!w.ball.live && w.ball.m.position.distanceTo(c.p) < 2.1) near = 'ball'; }
  if (S.mode !== 'play' || S.open) near = null; if (near !== S.near) { S.near = near; const p = $('#prompt'); p.hidden = !near; if (near) p.lastElementChild.textContent = near === 'ball' ? 'Take the shot' : near.st.kind === 'gate' ? 'Go to departures' : near.st.kind === 'path' ? 'PATH station' : near.st.kind === 'skills' ? 'Technical skills' : near.st.title === 'Hi, I’m Saumya' ? 'Home' : near.st.title; }
  w.fish.forEach((f, i) => { if (f.on && S.mode === 'play' && Math.abs(f.x - c.p.x) < .85 && Math.abs(f.z - c.p.z) < .85 && Math.abs(f.y - c.p.y - .5) < 1.1) { f.on = false; const n = w.fish.filter(q => !q.on).length; toast(n === w.fish.length ? 'Every fish on the street. Very full cat.' : `${n} of ${w.fish.length} fish`); } s1.setScalar(f.on ? .62 : 0); w.fishM.setMatrixAt(i, m1.compose(v1.set(f.x, f.y + Math.sin(t * 2 + i) * .1, f.z), q1.setFromEuler(e1.set(0, t * 1.3 + i, 0)), s1)); }); w.fishM.instanceMatrix.needsUpdate = true;
  { const q = { x: c.p.x, z: c.p.z, speed: c.speed, loud: c.meow > 0 }; w.birds.update(dt, t, q); w.rats.update(dt, t, q); }
  w.crowd_.update(t, dt, { on: S.mode === 'play', low: c.p.y < 1, s: c.s, d: c.d, still: S.idle || 0, vs: c.speed * Math.cos(c.yaw - w.path.heading(c.s)) });
  for (const { p, s } of w.walk) p.hide = (Math.hypot(p.x - camera.position.x, p.z - camera.position.z) < 1.1 && camera.position.y < p.y + 2.3) || !!(S.open && S.open.s && Math.abs(s - S.open.s + 2) < 11);
  const soft = w.cars.some(v => v.route) ? [{ x: c.p.x, z: c.p.z, r: c.p.y < 2 ? .5 : -9 }, ...w.walk.flatMap(m => { const { x, z } = m.p, vx = (x - (m.ox ?? x)) / dt, vz = (z - (m.oz ?? z)) / dt; m.ox = x; m.oz = z; const now = { x, z, r: .34 }; return vx * vx + vz * vz < .1 || vx * vx + vz * vz > 9 ? [now] : [now, { x: x + vx * .9, z: z + vz * .9, r: .34 }]; })] /* where they are, and where they are about to step */ : null;
  for (const v of w.cars) { // keep distance, stop for the cat and for red lights
    if (v.route) { const edge = drive(v, dt, t, w, soft), hide = S.open && S.open.s && Math.abs(v.s - S.open.s + 2) < 19 && v.at < 50; v.k = lerp(v.k, hide ? 0 : 1, 1 - Math.exp(-dt * 7)); v.g.scale.setScalar(clamp(Math.min(edge / 3, v.k), .001, 1)); const p = v.rider.p, a = v.yaw; p.x = v.g.position.x + Math.sin(a) * v.rider.z; p.z = v.g.position.z + Math.cos(a) * v.rider.z; p.y = v.g.position.y + v.rider.y; p.ry = a; p.hide = v.k < .9 || edge < 3; continue; }
    const ax = v.L * .62, bends = typeof v.d === 'function', d0 = bends ? v.d(v.s - ax) : v.d, d1 = bends ? v.d(v.s + ax) : v.d, d = (d0 + d1) / 2, ds = (c.s - v.s) * v.dir, block = ds > 0 && ds < v.L + 6 && Math.abs(c.d - d) < 2.2 && c.p.y < 2; v.at = d; let gap = w.sg ? w.sg.wait(t, v.s, v.dir) - v.L - .4 : 1e3; if (gap < -1.5) gap = 1e3; for (const o of w.cars) if (o !== v && (o.dir === v.dir || o.cross) && Math.abs((o.at ?? 1e3) - d) < (o.cross ? 3.1 : 1.3)) { const g = (o.s - v.s) * v.dir; if (g > 0) gap = Math.min(gap, g - v.L - o.L - 1.8); } const A = (v.span || w.span)[0]; if (v.dir > 0 && v.s - A < .6 && w.cars.some(o => o.route && o.s < A + v.L + 7 && Math.abs(o.dd) < 9)) gap = 0; /* it appears once the way in is free */ if (block || w.crowd_.onRoad(v.s, v.dir, v.L + 5 + v.v * .8, d)) gap = 0;
    const want = Math.min(v.v0, Math.sqrt(Math.max(0, gap) * 5)); v.v = lerp(v.v, want, 1 - Math.exp(-dt * (want < v.v ? 6 : 1.1))); v.s += v.v * v.dir * dt; const [a, z] = v.span || w.span; if (v.s > z) v.s = a; if (v.s < a) v.s = z;
    const [x, zz] = w.path.pos(v.s, d), bend = Math.atan2(d1 - d0, 2 * ax); /* both axles keep to the lane, so the tail of a bus never swings out of it */ v.g.position.set(x, w.road.roadY(v.s, d), zz); v.g.rotation.y = w.path.heading(v.s) - bend + (v.dir < 0 ? Math.PI : 0);
    const edge = Math.min(v.s - a, z - v.s), hide = S.open && S.open.s && Math.abs(v.s - S.open.s + 2) < 19; v.k = lerp(v.k ?? 1, hide ? 0 : 1, 1 - Math.exp(-dt * 7)); v.g.scale.setScalar(clamp(Math.min(edge / 5, v.k), .001, 1)); if (v.rider) { const p = v.rider.p, a = v.g.rotation.y; p.x = x + Math.sin(a) * v.rider.z; p.z = zz + Math.cos(a) * v.rider.z; p.y = v.g.position.y + v.rider.y; p.ry = a; p.hide = v.k < .9 || edge < 5; } }
  w.wheels.update(camera, dt); w.sg?.update(t);
  if (w.dets) for (const q of w.dets) { const on = Math.abs(c.s - w.siteS) < 13; q.g.visible = on && S.mode !== 'cine'; if (q.me) q.g.position.set(c.p.x, c.p.y + .36, c.p.z); q.g.rotation.y = Math.atan2(camera.position.x - q.g.position.x, camera.position.z - q.g.position.z); }
  for (const a of w.air || []) a.tick(c.p.x, w.ground(c.s, c.d), c.p.z); // litter and dust stay near the cat
  key.intensity = w.key[1] * (1 - (w.clouds || 0) * (.5 + .5 * Math.sin(t * .13) * Math.sin(t * .049 + 1.3))); // thin cloud passing the sun
  w.update(t, dt, cat); camera.updateMatrixWorld(); w.folk.update(dt, camera);
}

// ── frame ───────────────────────────────────────────────────
const sky_ = w => { w.sky.position.copy(camera.position); if (w.sea) { w.sea.position.x = Math.round(camera.position.x); w.sea.position.z = Math.round(camera.position.z); } };
const shade = p => { key.target.position.set(p.x, 0, p.z); key.position.copy(key.target.position).addScaledVector(key.dir, 60); };
const pinEl = PLACES.map(p => { const b = document.createElement('button'); b.className = 'pin'; b.dataset.city = p.w; b.innerHTML = '<b></b><i></i><span></span>'; b.firstChild.textContent = p.name; b.children[1].textContent = p.short; b.setAttribute('aria-label', `${p.name}, ${p.where}`); b.lastChild.textContent = p.where; b.onclick = () => { started(); focusPlace(p); }; $('#pins').append(b); return b; });
function pins(w) {
  camera.updateMatrixWorld(); const f = w.state.focus, put = []; $('#pins').classList.toggle('off', !!f); PLACES.forEach((p, i) => {
    const e = pinEl[i], W = (p.w2 ||= e.offsetWidth / 2) + 10; v1.copy(p.pin).project(camera); let x = (v1.x * .5 + .5) * innerWidth, y = (-v1.y * .5 + .5) * innerHeight; const on = v1.z < 1 && x > -60 && x < innerWidth * (w.state.k ? 1 : 1.5) && y > 130 && y < innerHeight * .66 && !f; x = clamp(x, W, innerWidth - W);
    if (on) { for (const q of put) if (Math.abs(q[0] - x) < q[2] + W && Math.abs(q[1] - y) < 62) y = q[1] - 62; put.push([x, y, W]); } e.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%)`; e.classList.toggle('on', on);
  });
  const cap = w.state.cap && !f ? w.state.cap.name : ''; if ($('#cap').textContent !== cap) $('#cap').textContent = cap;
}
// What the cat pays attention to. It picks one thing, watches it for a while, looks away again, and drops everything for something quick.
const W = { hit: null, hold: 0, rest: 1, heard: null }, angle = (x, z) => { const a = Math.atan2(x - c.p.x, z - c.p.z) - c.yaw; return Math.atan2(Math.sin(a), Math.cos(a)); };
function watch(w, dt) {
  const calmly = c.speed < .4, seen_ = []; const add = (o, v, reach, y, prey) => { const x = o.x ?? o.position.x, z = o.z ?? o.position.z, d = Math.hypot(x - c.p.x, z - c.p.z); if (d < .5 || d > reach || Math.abs(angle(x, z)) > 1.9) return; seen_.push({ o, v: v - d / reach * .6, y, prey, d }); };
  for (const b of w.birds.all) b.fly >= 0 ? add(b, 1.7, 13, () => b.y) : add(b, 1.1, 8, () => b.y + .1, true); for (const r of w.rats.list) if (r.state !== 'hid') add(r, 2.6, 9, () => r.y, true);
  for (const f of w.fish) if (f.on) add(f, .75, 4.5, () => f.y); if (w.ball) add(w.ball.m, w.ball.live ? 2 : .7, 7, () => w.ball.m.position.y); for (const v of w.cars) if (v.v > 1.5) add(v.g, .7, 9, () => 1); for (const q of w.walk) if (!q.p.hide) add(q.p, .55, 4, () => q.p.y + 1.3); if (S.near?.g) add(S.near.g, .8, 4, () => 1.7); if (W.heard && (W.heard.t -= dt) > 0) add(W.heard, 2.2, 90, () => 2.2);
  const top = seen_.reduce((a, q) => (!a || q.v > a.v ? q : a), null), held = W.hit && seen_.find(q => q.o === W.hit); W.hold -= dt; W.rest -= dt;
  if (W.hit && (!held || W.hold < 0)) { W.hit = null; W.rest = calmly ? 1 + Math.random() * 2 : 2.5 + Math.random() * 4; } // seen enough
  if (top && ((!W.hit && W.rest < 0) || (top.v > 1.5 && top.v > (held?.v ?? 0) + .7 && top.o !== W.was))) { W.hit = W.was = top.o; W.hold = calmly ? 1.4 + Math.random() * 2.8 + (top.prey ? 2 : 0) : .5 + Math.random() * .7; W.now = top; }
  const now = W.hit && (seen_.find(q => q.o === W.hit) || W.now); if (!now || c.speed > 5.5) return { gaze: null, hunt: 0 }; const x = now.o.x ?? now.o.position.x, z = now.o.z ?? now.o.position.z;
  return { gaze: [angle(x, z), Math.atan2(now.y() - c.p.y - .42, Math.max(.6, now.d)), now.prey ? 1 : now.v > 1.4 ? .8 : .25], hunt: now.prey && calmly && now.d < 6 && S.idle > .8 ? 1 : 0 };
}

// A train going by makes the cat look up
function hear(w, dt) {
  sound.tick(); W.wait = Math.max(0, (W.wait || 0) - dt); if (!w.train) return; const T = w.train, car = T.children[0].position.x;
  if (T.visible && !W.wait && car !== T.was && Math.abs(car - (T.was ?? car)) > dt * 3 && Math.hypot(T.position.x - c.p.x, T.position.z - c.p.z) < 43) { W.heard = { x: T.position.x, z: T.position.z, t: 3 }; W.wait = 45; } T.was = car;
}
function tick(dt) {
  S.dof = 0;  S.t += dt; U.t.value = S.t; const w = S.world; readInput(); c.meow = Math.max(0, c.meow - dt);
  const narrow = innerWidth < 760 && innerHeight > innerWidth, card_ = S.open || S.world.state?.focus, sx = card_ && !narrow ? Math.min(215, innerWidth * .24) : 0, sy = card_ && narrow ? innerHeight * .29 : 0; S.shift = lerp(S.shift, sx, 1 - Math.exp(-dt * 4)); S.shiftY = lerp(S.shiftY || 0, sy, 1 - Math.exp(-dt * 4)); camera.setViewOffset(innerWidth, innerHeight, S.shift, S.shiftY, innerWidth, innerHeight);
  if (S.cine) {
    const q = S.cine, k = Math.min(dt, q.dur - q.t); q.t += dt; q.fn(Math.min(q.t, q.dur), k); if (STREET(w.id)) street(dt); shade(q.own ? jet.position : cat.group.position); $('#route').style.left = `${Math.min(1, (q.at + q.t) / TRIP) * 100}%`;
    if (q.t >= q.dur) { S.cine = null; if (S.trip) S.trip.at += q.dur; if (q.own) jet.removeFromParent(); q.done(); } sky_(w); $('#says').style.opacity = 0; return;
  }
  if (w.id === 'world') { w.update(S.t, dt, cat, camera, calm, { x: S.px, y: S.py }); key.target.position.set(w.center[0], 0, w.center[1]); key.position.copy(key.target.position).addScaledVector(key.dir, 600); pins(w); $('#says').style.opacity = 0; sky_(w); return; }
  if (w.id === 'tunnel') { const u = w.update(S.t, S.mode === 'flight' ? dt : dt * .3, cat, camera); $('#route').style.left = `${u * 100}%`; if (u > .97 && S.mode === 'flight') landed(); key.target.position.set(0, 0, 0); key.position.copy(key.dir).multiplyScalar(40); sky_(w); return; }
  if (!STREET(w.id)) { sky_(w); return; } // between two scenes of the flight
  {
    physics(dt);
    if (S.open && S.open.id !== 'contact') { const want = w.path.face(S.open.s, 1) + Math.PI + .35; c.yaw += Math.atan2(Math.sin(want - c.yaw), Math.cos(want - c.yaw)) * (1 - Math.exp(-dt * 4)); }
    cat.group.position.copy(c.p); cat.group.rotation.set(0, c.yaw, 0); const o = c.was || { x: c.p.x, z: c.p.z, a: c.yaw }, dx = c.p.x - o.x, dz = c.p.z - o.z, cs = Math.cos(o.a), sn = Math.sin(o.a), look = watch(w, dt); c.was = { x: c.p.x, z: c.p.z, a: c.yaw };
    // the paws are planted by how far the cat really moved, so they never slide
    cat.update(dt, { speed: Math.min(c.speed, c.real * 1.05), grounded: c.grounded, vy: c.v.y, turn: c.turn, crouch: c.load > 0 ? 1 : 0, sit: c.sit || (S.idle > 6 && !look.hunt), meow: c.meow > 0, wind: 0, hunt: look.hunt, gaze: look.gaze, move: [dx * cs - dz * sn, dx * sn + dz * cs, Math.atan2(Math.sin(c.yaw - o.a), Math.cos(c.yaw - o.a))] });
    if (!S.trip) hear(w, dt); cat.group.updateMatrixWorld();
    follow(dt); street(dt); fill.position.set(c.p.x + (camera.position.x - c.p.x) * .45, c.p.y + 1.7, c.p.z + (camera.position.z - c.p.z) * .45);
    v1.copy(S.open ? S.aim : c.p); if (!S.open) v1.add(v2.set(Math.sin(S.yaw) * 9, 0, Math.cos(S.yaw) * 9)); const g = 52 / 2048 * 4; S.dof = S.open && S.open.id !== 'contact' ? camera.position.distanceTo(c.p) : 0; v1.x = Math.round(v1.x / g) * g; v1.z = Math.round(v1.z / g) * g; v1.y = 0; key.target.position.copy(v1); key.position.copy(v1).addScaledVector(key.dir, 60);
  }
  sky_(w);
  const say = $('#says'); if (c.meow > 0) { v1.copy(c.p); v1.y += .85; v1.project(camera); say.style.transform = `translate(${(v1.x * .5 + .5) * innerWidth + 12}px,${(-v1.y * .5 + .5) * innerHeight - 30}px)`; say.style.opacity = 1; } else say.style.opacity = 0;
}
let W0 = 0, H0 = 0; function size() { // the canvas follows the screen, the scene behind it follows what the machine can do
  const w = innerWidth, h = innerHeight, out = quality.out, k = quality.ratio; if (renderer.getPixelRatio() !== out || w !== W0 || h !== H0) { renderer.setPixelRatio(out); renderer.setSize(w, h, false); W0 = w; H0 = h; }
  pipe.size(Math.round(w * k), Math.round(h * k), canvas.width, canvas.height); camera.aspect = w / h; camera.fov = camera.aspect < .8 ? 62 : 50; camera.updateProjectionMatrix(); halos.px.value = h * k * .62;
}
const effects = () => { const l = quality.lean; pipe.configure({ ...TARGET, steps: l ? 0 : TARGET.steps, msaa: l > 1 ? (touch ? 0 : 2) : TARGET.msaa }); const s = l > 1 ? 1024 : TARGET.shadow; if (key.shadow.mapSize.x !== s) { key.shadow.mapSize.set(s, s); key.shadow.map?.dispose(); key.shadow.map = null; } S.fresh = true; S.lean = l; };
addEventListener('resize', () => { for (const p of PLACES) p.w2 = 0; }); let settle = 0; const resized = () => { size(); if (S.world && running) { S.fresh = true; } clearTimeout(settle); settle = setTimeout(size, 250); }; // some phones report the old size for a moment after turning
addEventListener('resize', resized); screen.orientation?.addEventListener?.('change', resized); window.visualViewport?.addEventListener('resize', resized);
// Small things (handles, bolts, crates) are skipped where they would be only a few pixels tall
let turnOf = 0; function detail(w) {
  if (!w.small) { w.small = []; w.root.traverse(o => { if (o.userData.reach || o.geometry?.light?.isBufferGeometry) w.small.push(o); }); } const p = camera.position, n = w.small, step = S.snap || S.fresh ? 1 : 6; turnOf = (turnOf + 1) % step;
  for (let i = turnOf; i < n.length; i += step) { const o = n[i], b = o.geometry.boundingSphere, d = v3.copy(b.center).applyMatrix4(o.matrixWorld).distanceTo(p) - b.radius, g = o.geometry; if (o.userData.reach) o.visible = d < o.userData.reach; if (d > LIGHT + 1) { if (g.light) o.geometry = g.light; } else if (d < LIGHT - 1 && g.full) o.geometry = g.full; }
}
let drawn = 0; const draw = () => {
  const w = S.world; detail(w); if (cat.group.visible) cat.comb(pipe.h / (2 * Math.tan(camera.fov * Math.PI / 360) * Math.max(.3, v3.copy(cat.group.position).distanceTo(camera.position)))); if (w.mirror) { const on = camera.position.y < 14; w.mirrorOn.value = on ? 1 : 0; if (on) { camera.updateMatrixWorld(); w.mirror.onBeforeRender(renderer, scene, camera); } } // what the wet street sees
  const now = performance.now(); if (S.fresh || S.snap || (S.live && now - drawn > quality.redraw)) { renderer.shadowMap.needsUpdate = true; S.fresh = false; drawn = now; } // shadows are redrawn 20 to 30 times a second, and once for the map
  pipe.render(scene, camera, w.sky.u.sun.value, key.dir);
};
let last = 0; function loop(now) { requestAnimationFrame(loop); if (now - last < quality.gap) return; /* a 120 Hz phone gains heat, not beauty */ const raw = (now - last) / 1000; last = now; const dt = Math.min(.05, raw || .016); passage.before(); tick(dt); passage.after(dt); if (passage.blind) return; pipe.dof = lerp(pipe.dof, S.dof ? 1 : 0, 1 - Math.exp(-dt * 3)); pipe.focus = lerp(pipe.focus, S.dof || pipe.focus, 1 - Math.exp(-dt * 5)); draw();
  if (!document.hidden && quality.watch(raw)) { if (quality.lean !== S.lean) effects(); size(); } }

// ── buttons ─────────────────────────────────────────────────
function show(id) { passport(seen); if (!modal()) $('#' + id).showModal(); }
document.addEventListener('click', e => {
  const b = e.target.closest('button,a'); if (e.target.tagName === 'DIALOG') { e.target.close(); return; } if (!b) return; const d = b.dataset;
  if (d.open) show(d.open); else if (d.close !== undefined) b.closest('dialog').close(); else if (d.cert !== undefined) { e.preventDefault(); certificate(+d.cert); } else if (d.go) { $('#passport').close(); go(d.go); } else if (d.act === 'close') close(); else if (d.act === 'next') go(after(S.open).id); else if (d.act === 'board') { close(); fly(); } else if (d.act === 'ride') ride(); else if (d.act === 'map') focusPlace(null); else if (d.mode === 'world') showWorld(); else if (d.mode === 'play') play();
});
$('#prompt').onclick = act; $('#land').onclick = () => (S.mode === 'cine' ? skip() : landed()); $('#tjump').onclick = jump; $('#tmeow').onclick = meow;

// ── boot ────────────────────────────────────────────────────
const reveal = () => { document.body.classList.remove('is-loading'); $('#loading').hidden = true; $('#start').textContent = S.last ? 'Continue the journey' : 'Start the journey'; $('#poster')?.addEventListener('transitionend', e => e.currentTarget.remove()); };
let running = false; const run = () => { if (!running) { running = true; requestAnimationFrame(loop); } };
// The light version of each city, added to the map one after the other
async function charts(w, stop = () => false) {
  for (const id of ['newyork', 'jersey', 'mumbai']) await inLine(async () => { if (w.has[id] || stop()) return; const { root } = await build[id](await FILES[id]())({ map: true, tex: { certs: [] } }); await precompile(root); w.add(id, root); S.fresh = true; progress(.55 + .15 * Object.keys(w.has).length); });
}
// early: what the visitor has already pressed. The page works from the start, so this may be Start itself
let early = {}; export async function boot(e) {
  early = e; early.failed = () => unavailable(); effects(); size(); save(); progress(.1, 'Waking the cat');
  const [shape] = await Promise.all([growCat(touch ? .74 : 1), loadTextures(renderer, { small: touch && Math.min(screen.width, screen.height) < 600, relief: !touch }), letters([])]); dismiss(); await breath();
  cat = shared.cat = new Cat(shape); cat.group.scale.setScalar(CAT); scene.add(cat.group); cat.coat(TARGET.fur); await breath(); progress(.4, 'Raising the sun');
  const straight = async () => { early.play = false; S.mode = 'world'; await play(); run(); reveal(); }; early.ready = play;
  if (early.play) { early.ready = () => {}; await straight(); early.ready = play; return; }
  early.ready = () => { early.play = true; $('#fade').classList.add('on', 'busy'); }; await ready('world'); if (early.play) { await straight(); early.ready = play; return; }
  enter('world'); await charts(S.world, () => early.play); if (early.play) { await straight(); early.ready = play; return; } early.ready = play;
  uiFor(); tick(.016); draw(); await frames(2); progress(1); pace.frame = true; pace.budget = 5; run(); reveal(); pictures();
}
if (import.meta.env.DEV) window.dev = { S, c, passage, ready, charts, pace, quality, pipe, camera, scene, renderer, go: id => go(id), enter, place, tick, draw, get cat() { return cat; }, make, key, sound, W, get fly() { return fly; }, landed: () => landed() }; // for testing only, left out of the build
