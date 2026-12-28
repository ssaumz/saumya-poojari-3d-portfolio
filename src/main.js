import * as THREE from './three.js';
import { STOPS, CERTS } from './data.js';
import { Builder, lerp, clamp, rng, halos } from './kit.js';
import { Cat } from './cat.js';
import { buildMumbai } from './mumbai.js';
import { buildJersey } from './jersey.js';
import { buildNewYork } from './newyork.js';
import { buildFlight, buildTunnel, makePlane } from './flight.js';
import { buildOverview, PLACES } from './overview.js';
import { Pipeline, loadTextures, U } from './materials.js';
import { sound } from './sound.js';
import { $, card, placeCard, passport, resume, certificate, toast } from './ui.js';

const canvas = $('#scene'), calm = matchMedia('(prefers-reduced-motion:reduce)').matches, touch = matchMedia('(pointer:coarse)').matches, frames = n => new Promise(r => { const f = () => (n-- ? requestAnimationFrame(f) : r()); f(); }), wait = ms => new Promise(r => setTimeout(r, ms));
let renderer; try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); } catch { noWebGL(); throw new Error('WebGL is not available'); }
function noWebGL() { document.body.classList.remove('is-loading'); const b = $('#start'); b.disabled = false; b.textContent = 'Open the classic version'; b.onclick = () => (location.href = 'classic.html'); resume(); document.querySelectorAll('[data-open=resume]').forEach(e => (e.onclick = () => $('#resume').showModal())); $('#resume').onclick = e => e.target.closest('[data-close]') && $('#resume').close(); }
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; const pipe = new Pipeline(renderer), pmrem = new THREE.PMREMGenerator(renderer); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.localClippingEnabled = true;

const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, .1, 3600), fog = new THREE.Fog('#fff', 50, 260); scene.fog = fog; scene.background = new THREE.Color('#2b1a4d');
const hemi = new THREE.HemisphereLight(), key = new THREE.DirectionalLight(), fill = new THREE.PointLight('#e8d4ff', 3.2, 7, 1.6); scene.add(hemi, key, key.target, fill);
key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 110 }); key.shadow.bias = -.0006; key.shadow.normalBias = .05;
const CAT = .76, cat = new Cat(); cat.group.scale.setScalar(CAT); scene.add(cat.group);

// ── state ───────────────────────────────────────────────────
const S = { mode: 'world', px: 0, py: 0, world: null, worlds: {}, t: 0, near: null, open: null, yaw: 0, pitch: .3, dist: 5.3, shift: 0, shots: 0, idle: 0 };
const c = { p: new THREE.Vector3(), v: new THREE.Vector3(), yaw: 0, speed: 0, turn: 0, grounded: true, meow: 0, sit: false };
let seen = new Set(); try { seen = new Set(JSON.parse(localStorage.getItem('cat-stamps') || '[]').filter(i => STOPS.some(s => s.id === i))); } catch { /* private mode */ }
const save = () => { try { localStorage.setItem('cat-stamps', JSON.stringify([...seen])); } catch { /* private mode */ } $('#count').textContent = `${seen.size}/${STOPS.length}`; };
const shared = { tex: {}, cat };

// ── per-world extras: markers, fish, pigeons ────────────────
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), m1 = new THREE.Matrix4(), q1 = new THREE.Quaternion(), e1 = new THREE.Euler(), s1 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
const ringG = new THREE.RingGeometry(.95, 1.15, 40).rotateX(-Math.PI / 2), beamG = new THREE.CylinderGeometry(1.05, 1.05, 2, 32, 1, true);
{ const p = beamG.attributes.position, col = []; for (let i = 0; i < p.count; i++) { const k = p.getY(i) < 0 ? .2 : 0; col.push(k, k, k); } beamG.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); }
const pawG = (() => { const b = new Builder(); b.kind = 'glow'; b.ball(0, 0, 0, .3, '#fff', { sy: .82, sz: .4 }); for (const [x, y] of [[-.34, .26], [-.13, .44], [.13, .44], [.34, .26]]) b.ball(x, y, 0, .12, '#fff', { sy: 1.25, sz: .8 }); const g = b.build(); return g.glow.geometry; })();
const fishG = (() => { const s = new THREE.Shape(); s.moveTo(.34, 0); s.quadraticCurveTo(.12, .2, -.16, .03); s.lineTo(-.36, .17); s.lineTo(-.3, 0); s.lineTo(-.36, -.17); s.lineTo(-.16, -.03); s.quadraticCurveTo(.12, -.2, .34, 0); return new THREE.ExtrudeGeometry(s, { depth: .06, bevelEnabled: true, bevelSize: .025, bevelThickness: .03, bevelSegments: 2, curveSegments: 10 }); })();
const birdG = (() => { const b = new Builder(); b.ball(0, .17, 0, .13, '#8d88a8', { sz: 1.6, n: 10 }); b.ball(0, .32, .17, .075, '#5a7a86', { n: 8 }); b.cyl(0, .3, .24, .025, .08, '#ffb02e', { rx: 1.5, n: 5 }); for (const x of [1, -1]) b.box(x * .13, .17, -.04, .06, .1, .32, '#6d6890', { flat: true }); b.box(0, .17, -.27, .14, .03, .16, '#5a5578', { flat: true }); return b.build().matte.geometry; })();
function dress(w) {
  w.stops = STOPS.filter(s => s.world === w.id); w.marks = w.stops.map(st => {
    const side = st.side || 1, d = side > 0 ? 7.4 : -8.6, [x, z] = w.path.pos(st.s, d), g = new THREE.Group(); g.position.set(x, .2, z); const mat = new THREE.MeshBasicMaterial({ color: '#ffb02e' });
    const beam = new THREE.Mesh(beamG, new THREE.MeshBasicMaterial({ color: '#ffb02e', transparent: true, vertexColors: true, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false, fog: false })); beam.position.y = 1; const paw = new THREE.Mesh(pawG, mat); paw.position.y = 2.3; g.add(new THREE.Mesh(ringG, mat), beam, paw); w.root.add(g); return { st, g, paw, mat, beam, x, z };
  });
  const r = rng(9), F = []; for (let i = 0, a = w.sRange[0] + 9; a < w.sRange[1] - 6; i++, a += (w.sRange[1] - w.sRange[0]) / 17) { const wall = w.id === 'mumbai' && i % 4 === 2, [x, z] = w.path.pos(a, wall ? -11.5 : [5.6, -7.6, -2, 6.4][i % 4] + r()); F.push({ x, z, y: wall ? 1.35 : i % 5 === 4 ? 1.9 : .75, on: true }); }
  w.fish = F; w.fishM = new THREE.InstancedMesh(fishG, new THREE.MeshLambertMaterial({ color: '#ffc94d', emissive: '#c26a1a', emissiveIntensity: .75 }), F.length); w.fishM.frustumCulled = false; w.root.add(w.fishM);
  w.birds = w.pigeons.flatMap(([s, d]) => Array.from({ length: 11 }, () => { const [x, z] = w.path.pos(s + (r() - .5) * 7, d + (r() - .5) * 4), gy = w.ground(s, d); return { hx: x, hz: z, x, z, y: gy, hy: gy, a: r() * 6.28, fly: -1, r: r() }; }));
  w.birdM = new THREE.InstancedMesh(birdG, new THREE.MeshLambertMaterial({ vertexColors: true }), w.birds.length); w.birdM.frustumCulled = false; w.root.add(w.birdM);
  if (w.people) { const q = rng(21), n = w.people.reduce((a, m) => a + m.count, 0); w.walk = Array.from({ length: n }, () => ({ s: w.sRange[0] - 10 + q() * (w.sRange[1] - w.sRange[0] + 20), d: w.lanes[Math.floor(q() * w.lanes.length)] + (q() - .5) * .5, dir: q() < .5 ? 1 : -1, v: .95 + q() * .5, k: .93 + q() * .12 })); }
  if (w.site) { w.dets = [...w.site.targets, [null, false]].map(([p, ok]) => { const b = new Builder(), k = ok ? '#4affb0' : '#ff5a6a', h = p ? 2.1 : 1.6, wd = p ? 1.2 : 1.7; b.kind = 'glow'; for (const x of [-1, 1]) b.box(x * wd / 2, -h / 2, 0, .035, h, .01, k); for (const y of [-h / 2, h / 2]) b.box(0, y, 0, wd, .035, .01, k); b.sign(ok ? 'Helmet' : 'No helmet', 0, h / 2 + .05, 0, ok ? 1 : 1.3, .34, { bg: k, color: '#12221c', lit: 1 }); const g = b.build(); w.root.add(g); if (p) g.position.copy(p); return { g, me: !p }; }); }
  if (w.court) { const b = new THREE.Mesh(new THREE.SphereGeometry(.42, 24, 18), new THREE.MeshLambertMaterial({ color: '#f0772a' })); b.castShadow = true; const lm = new THREE.MeshLambertMaterial({ color: '#4a1f14' }); for (const [rx, ry] of [[0, 0], [Math.PI / 2, 0], [0, Math.PI / 2]]) { const l = new THREE.Mesh(new THREE.TorusGeometry(.42, .011, 6, 36), lm); l.rotation.set(rx, ry, 0); b.add(l); } b.position.copy(w.court.spot); w.root.add(b); w.ball = { m: b, v: new THREE.Vector3(), live: false, made: 0, rest: 0 }; }
  if (w.train) { const a = w.train.rotation.y, n = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)), P = [new THREE.Plane(n.clone(), 0), new THREE.Plane(n.clone().negate(), 0)]; P[0].constant = w.train.clip - n.dot(w.train.position); P[1].constant = w.train.clip + n.dot(w.train.position); w.train.traverse(o => { if (o.material) { const m = o.material.clone(); m.onBeforeCompile = o.material.onBeforeCompile; m.clippingPlanes = P; o.material = m; } }); }
}
const make = { mumbai: () => { const w = buildMumbai(shared); dress(w); return w; }, jersey: () => { const w = buildJersey(shared); dress(w); return w; }, newyork: () => { const w = buildNewYork(shared); dress(w); return w; }, flight: buildFlight, tunnel: buildTunnel, world: () => buildOverview(S.worlds) };
const STREET = id => id === 'mumbai' || id === 'jersey' || id === 'newyork';
function enter(id) {
  if (S.world) { S.world.leave?.(); S.world.root.removeFromParent(); } const w = S.worlds[id] || (S.worlds[id] = make[id]()); S.world = w; scene.add(w.root); w.enter?.();
  { const q = w.shadow || 26, k = key.shadow.camera; Object.assign(k, { left: -q, right: q, top: q, bottom: -q, far: w.shadow ? 1200 : 110 }); k.updateProjectionMatrix(); key.shadow.normalBias = w.shadow ? .5 : .05; key.shadow.bias = w.shadow ? -.0012 : -.0006; renderer.shadowMap.autoUpdate = !w.shadow; renderer.shadowMap.needsUpdate = true; }
  fog.color.set(w.fog[0]); fog.near = w.fog[1]; fog.far = w.fog[2]; hemi.color.set(w.hemi[0]); hemi.groundColor.set(w.hemi[1]); hemi.intensity = w.hemi[2]; key.color.set(w.key[0]); key.intensity = w.key[1]; key.dir = new THREE.Vector3(...w.key[2]).normalize();
  document.body.classList.toggle('jersey', id === 'jersey'); sound.mode(id); cat.scarf(id === 'jersey' || id === 'newyork' || id === 'tunnel' ? '#d4213d' : '#ffb02e'); cat.group.scale.setScalar(CAT); light(w); cat.group.rotation.set(0, 0, 0); cat.group.visible = true; fill.visible = STREET(id); if (STREET(id)) place(...w.start); $('#chapter').textContent = { flight: 'Somewhere over the ocean', tunnel: 'Under the Hudson' }[id] || w.name;
}
function light(w) { // reflections come from the world's own sky
  if (!w.envT) { const e = new THREE.Scene(), k = w.sky.clone(); k.position.set(0, 0, 0); e.add(k); const g = new THREE.Mesh(new THREE.CircleGeometry(300, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(w.hemi[1]).multiplyScalar(.45) })); g.position.y = -14; e.add(g); w.envT = pmrem.fromScene(e, .02, .1, 900).texture; }
  scene.environment = w.envT; scene.environmentIntensity = w.env ?? .7; U.night.value = w.night ?? .5; U.wetness.value = w.wet ?? 0; pipe.exposure = w.exposure ?? 1.05; pipe.out.material.uniforms.warm.value.set(w.warm || '#fff'); if (w.sea) w.sea.mirror(pipe.tier > 2);
}
function place(s, d, yaw) { const w = S.world, [x, z] = w.path.pos(s, d); c.p.set(x, w.ground(s, d), z); c.v.set(0, 0, 0); c.yaw = yaw ?? w.path.heading(s); c.speed = 0; c.grounded = true; S.yaw = w.path.heading(s); S.pitch = .3; S.snap = true; }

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
let drag = null; canvas.addEventListener('pointerdown', e => { document.activeElement?.blur?.(); if (S.mode === 'cine') return skip(); if (S.mode === 'world') return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); });
addEventListener('pointermove', e => { S.px = e.clientX / innerWidth * 2 - 1; S.py = 1 - e.clientY / innerHeight * 2; }); canvas.addEventListener('pointermove', e => { if (!drag || drag.id !== e.pointerId) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; if (S.mode === 'flight') { drag.ix = clamp((drag.ix || 0) + dx * .03, -1, 1); drag.iy = clamp((drag.iy || 0) - dy * .03, -1, 1); return; } S.yaw -= dx * .0052; S.pitch = clamp(S.pitch + dy * .004, -.05, 1.15); S.free = 1.6; });
const undrag = () => { drag = null; }; canvas.addEventListener('pointerup', undrag); canvas.addEventListener('pointercancel', undrag); canvas.addEventListener('wheel', e => { S.dist = clamp(S.dist + e.deltaY * .006, 3.4, 11); }, { passive: true });
const sk = $('#stick'); let sid = null; const move = e => { const r = sk.getBoundingClientRect(), x = (e.clientX - r.left - r.width / 2) / 48, y = (e.clientY - r.top - r.height / 2) / 48, l = Math.max(1, Math.hypot(x, y)); stick.x = x / l; stick.y = -y / l; sk.firstElementChild.style.transform = `translate(${stick.x * 40}px,${-stick.y * 40}px)`; if (S.open && Math.hypot(stick.x, stick.y) > .5) close(); };
sk.addEventListener('pointerdown', e => { sid = e.pointerId; sk.setPointerCapture(sid); move(e); }); sk.addEventListener('pointermove', e => e.pointerId === sid && move(e)); for (const n of ['pointerup', 'pointercancel']) sk.addEventListener(n, () => { sid = null; stick.x = stick.y = 0; sk.firstElementChild.style.transform = ''; });
function readInput() { let x = (keys.r ? 1 : 0) - (keys.l ? 1 : 0) + stick.x + (drag?.ix || 0), y = (keys.u ? 1 : 0) - (keys.d ? 1 : 0) + stick.y + (drag?.iy || 0); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } input.x = x; input.y = y; input.run = keys.run || Math.hypot(stick.x, stick.y) > .92; }
function jump() { if (S.mode === 'play' && !S.open && c.grounded) { c.v.y = 9.2; c.grounded = false; sound.jump(); } }
function meow() { c.meow = .7; sound.meow(); }
function act() { if (S.mode !== 'play') return; if (S.near === 'ball') shoot(); else if (S.near) open(S.near.st); }

// ── stops ───────────────────────────────────────────────────
const after = st => STOPS[STOPS.indexOf(st) + 1];
function open(st) {
  $('#help').hidden = true;
  const fresh = !seen.has(st.id); seen.add(st.id); save(); S.open = st; c.sit = true; S.shotT = 0; const nx = after(st); card(st, fresh, st.kind === 'gate' || st.kind === 'path' || !nx ? null : nx.stamp); if (fresh) setTimeout(() => sound.stamp(), calm ? 0 : 400); $('#prompt').hidden = true; $('#touch').hidden = true;
  if (S.world.win && st.id === 'contact') { c.p.copy(S.world.win.pos); c.v.set(0, 0, 0); c.yaw = S.world.win.ry + Math.PI; c.speed = 0; }
}
function close() { if (!S.open) return; S.free = 0; S.open = null; c.sit = false; $('#card').hidden = true; $('#touch').hidden = !touch || S.mode !== 'play'; document.activeElement?.blur?.();  }
async function go(id) {
  const st = STOPS.find(s => s.id === id); close(); focusPlace(null); started();
  if (st.world === 'flight') return fly();
  const w = S.worlds[st.world]; if (S.world !== w || !w) await through(st.world, st.place, { mumbai: 'Mumbai', jersey: 'New Jersey', newyork: 'New York' }[st.world], 'Next stop');
  const side = st.side || 1; place(st.s - 1.5, side > 0 ? 6.2 : -8.4); c.yaw = S.world.path.face(st.s, side) + Math.PI; S.yaw = S.world.path.heading(st.s); await frames(2); open(st);
}
async function through(id, text, route, from = 'Boarding pass') { S.mode = 'fade'; $('#fText').textContent = text; $('#fRoute').textContent = route; $('#fFrom').textContent = from; $('#fade').classList.add('on'); await wait(calm ? 50 : 650); await frames(2); enter(id); await warm(); await wait(calm ? 300 : 1100); S.mode = STREET(id) ? 'play' : id === 'world' ? 'world' : 'flight'; uiFor(); $('#fade').classList.remove('on'); }
async function warm() { S.snap = true; tick(1 / 60); await frames(2); }
async function fly() { close(); if (S.world.id === 'mumbai') await takeoff(); await through('flight', 'Passenger: one cat. Baggage: one scarf.', 'BOM → EWR'); S.world.reset(); $('#caught').innerHTML = ''; $('#pa').textContent = 'BOM'; $('#pb').textContent = 'EWR'; toast(touch ? 'Drag to steer. Catch the kites!' : 'Steer with arrow keys or WASD. Catch the kites!'); }
async function landed() {
  if (S.landing) return; S.landing = true; if (S.world.id === 'tunnel') { await through('newyork', 'Mind the gap. Manhattan is upstairs.', 'New York', 'World Trade Center'); S.landing = false; return; }
  await through('newyork', 'Look left: that’s the Hudson.', 'New York', 'Descending'); await arrive(); await through('jersey', 'Welcome to New Jersey. Mind the snow.', 'EWR', 'Arrivals'); S.landing = false; open(STOPS.find(s => s.id === 'flight'));
}
async function ride() { close(); await through('tunnel', 'Exchange Place to World Trade Center.', 'PATH', 'All aboard'); S.world.reset(); $('#caught').innerHTML = ''; $('#pa').textContent = 'NJ'; $('#pb').textContent = 'NY'; }
// ── cutscenes: a full-size airliner leaves Mumbai and comes in over the Hudson ──
let jet; const skip = () => { if (S.cine) S.cine.t = S.cine.dur; };
function scene_(dur, fn) { S.mode = 'cine'; uiFor(); cat.group.visible = false; if (!jet) jet = makePlane({ gear: true }); S.world.root.add(jet); return new Promise(done => { S.cine = { t: 0, dur, fn, done }; }); }
const takeoff = async () => { const [rx, rz] = S.world.runway; c.p.set(rx - 20, 0, rz - 40); await scene_(calm ? .1 : 9.2, t => { const z = rz - 1.2 * t - 2.7 * t * t, l = Math.max(0, t - 3.7), y = 2.95 + l * l * 1.35; jet.position.set(rx - l * l * .5, y, z); jet.rotation.set(Math.min(.24, l * .16), l * .045, Math.min(.2, l * .05)); if (t < 4.4) { camera.position.set(rx - 17 + t * .7, 1.7 + t * .12, rz - 32 - t * 4.5); v2.copy(jet.position); v2.y += 1.5; } else { const k = Math.min(1, (t - 4.4) / 2.2), e = k * k * (3 - 2 * k); v1.set(rx - 13.9, 2.2, rz - 51.8).lerp(v2.set(jet.position.x + 15, jet.position.y + 5.5, jet.position.z + 34), e); camera.position.copy(v1); v2.copy(jet.position); v2.x -= 7 * e; v2.y += 1.5; v2.z -= 14 * e; } camera.lookAt(v2); }); };
const arrive = async () => { c.p.set(-60, 0, -150); await scene_(calm ? .1 : 9, t => { const u = t / 9, z = -350 + u * 250, x = -66 - Math.sin(u * 2) * 8; jet.position.set(x, 74 - u * 30, z); jet.rotation.set(-.05, Math.PI - .05, -.08 * Math.sin(u * 3)); camera.position.set(x - 30 + u * 9, 90 - u * 36, z - 40 + u * 5); v2.set(x + 15, 48 - u * 14, z + 24); camera.lookAt(v2); }); };

// ── modes ───────────────────────────────────────────────────
function focusPlace(p) { const w = S.world; if (!w || w.id !== 'world') return; w.state.focus = p; $('#card').hidden = !p; $('#title').classList.toggle('gone', !!p); if (p) placeCard(p, seen); }
async function showWorld() { if (S.mode === 'fade' || S.mode === 'cine') return; if (S.world.id === 'world') return focusPlace(null); close(); if (STREET(S.world.id)) S.last = [S.world.id, c.s, c.d]; await through('world', 'Pick a place, or just enjoy the view.', 'The map', 'World overview'); focusPlace(null); }
async function play() { if (S.mode !== 'world') return; focusPlace(null); started(); const l = S.last; await through(l ? l[0] : 'mumbai', l ? 'Right where you left off.' : 'Walk, run, jump, meow.', { jersey: 'New Jersey', newyork: 'New York' }[l?.[0]] || 'Mumbai', 'Play'); if (l) { place(l[1], l[2]); } help(); }
function uiFor() { const m = S.mode, f = m === 'flight', st = m === 'play'; $('#flight').hidden = !f && m !== 'cine'; $('#flight .pass').hidden = !f; $('#caught').hidden = !f; $('#land').textContent = f && S.world.id === 'flight' ? 'Skip to landing' : 'Skip'; $('#hud').hidden = m === 'cine'; if (!st) $('#help').hidden = true; $('#route').className = S.world.id === 'tunnel' ? 'train' : ''; $('#touch').hidden = !touch || !st; $('#prompt').hidden = true; $('#title').classList.toggle('gone', m !== 'world'); $('#title').inert = m !== 'world'; $('#pins').hidden = m !== 'world'; $('#cap').hidden = m !== 'world'; for (const b of document.querySelectorAll('[data-mode]')) b.setAttribute('aria-pressed', (b.dataset.mode === 'world') === (m === 'world')); }
let began = false; function started() { if (began) return; began = true; sound.start(); }
let helped = false; function help() { if (helped) return; helped = true; const h = $('#help'); h.hidden = false; h.innerHTML = touch ? 'Use the stick to walk. Drag anywhere to look around.' : '<kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> walk &nbsp; <kbd>Shift</kbd> run &nbsp; <kbd>Space</kbd> jump &nbsp; <kbd>E</kbd> open'; setTimeout(() => h.classList.add('gone'), 9000); setTimeout(() => (h.hidden = true), 10000); }
const begin = play;

// ── basketball ──────────────────────────────────────────────
function shoot() { const b = S.world.ball, H = S.world.court.hoop, T = 1.15, G = 16; b.live = true; b.rest = 0; b.v.subVectors(H, b.m.position).divideScalar(T); b.v.y += .5 * G * T; b.aim = T; c.yaw = Math.atan2(H.x - c.p.x, H.z - c.p.z); if (c.grounded) { c.v.y = 4.5; c.grounded = false; } S.shots++; if (S.shots % 4 === 3) { b.v.x += (Math.random() - .5) * 1.4; b.v.z += .9; b.miss = true; } else b.miss = false; meow(); }
function ballStep(b, dt) {
  const w = S.world, m = b.m; if (b.live) {
    b.v.y -= 16 * dt; m.position.addScaledVector(b.v, dt); m.rotateX(-dt * 7);
    if (b.aim !== undefined && (b.aim -= dt) <= 0) { b.aim = undefined; if (b.miss) { sound.bounce(); toast('Off the rim! Captain’s orders: try again.'); b.v.set(-b.v.x * .4, 3, -b.v.z * .4); } else { b.made++; sound.swish(); toast(b.made === 1 ? 'Swish! Still got it.' : `Swish! ${b.made} made.`); b.v.multiplyScalar(.12); b.v.y = -3; } }
    if (m.position.y < .6) { m.position.y = .6; if (Math.abs(b.v.y) > 1.2) { sound.bounce(); b.v.y = Math.abs(b.v.y) * .62; } else b.v.y = 0; b.v.x *= .8; b.v.z *= .8; if ((b.rest += dt) > .1 && b.v.length() < .8) { b.live = false; b.back = 0; } }
  } else if (b.back !== undefined) { v1.copy(w.court.spot).setY(.6); const d = m.position.distanceTo(v1); if (d < .06) b.back = undefined; else { m.position.lerp(v1, 1 - Math.exp(-dt * 1.7)); m.rotateX(dt * Math.min(6, d * 2)); } } else m.position.y = .6;
}

// ── cat physics ─────────────────────────────────────────────
const R = .27;
function physics(dt) {
  const w = S.world, still = S.open || S.mode !== 'play'; const mag = still ? 0 : Math.hypot(input.x, input.y), top = input.run ? 9.6 : 5.6, want = mag * top;
  if (mag > .08) { const tgt = S.yaw + Math.atan2(-input.x, input.y), d = Math.atan2(Math.sin(tgt - c.yaw), Math.cos(tgt - c.yaw)); c.yaw += d * (1 - Math.exp(-dt * 11)); c.turn = clamp(d * 1.6, -1, 1); S.idle = 0; } else { c.turn = 0; S.idle += dt; }
  c.speed = lerp(c.speed, want, 1 - Math.exp(-dt * (want > c.speed ? 7 : 11))); if (c.speed < .05) c.speed = 0;
  if (still && S.open) { c.speed = 0; } let nx = c.p.x + Math.sin(c.yaw) * c.speed * dt, nz = c.p.z + Math.cos(c.yaw) * c.speed * dt;
  let [s, d] = w.path.locate(nx, nz); const s0 = clamp(s, ...w.sRange); let d0 = clamp(d, w.dMin(s0), w.dMax(s0)); if (w.ground(s0, d0) > c.p.y + .35) d0 = w.path.locate(c.p.x, c.p.z)[1]; if (s0 !== s || d0 !== d) [nx, nz] = w.path.pos(s0, d0);
  let floor = w.ground(s0, d0);
  for (const o of w.colliders) {
    const dx = nx - o.x, dz = nz - o.z; if (Math.abs(dx) + Math.abs(dz) > o.w + o.d + 2) continue; const lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c, ox = o.w - Math.abs(lx), oz = o.d - Math.abs(lz);
    if (ox > -.12 && oz > -.12 && o.top <= c.p.y + .36) { floor = Math.max(floor, o.top); continue; }
    if (o.top > c.p.y + .36 && o.base < c.p.y + 1 && ox > -R && oz > -R) { let ax = lx, az = lz; if (ox < oz) ax = Math.sign(lx || 1) * (o.w + R); else az = Math.sign(lz || 1) * (o.d + R); nx = o.x + ax * o.c + az * o.s; nz = o.z - ax * o.s + az * o.c; }
  }
  for (const v of w.cars) { const dx = nx - v.g.position.x, dz = nz - v.g.position.z, a = v.g.rotation.y, lx = dx * Math.cos(a) - dz * Math.sin(a), lz = dx * Math.sin(a) + dz * Math.cos(a); if (Math.abs(lx) < 1.3 && Math.abs(lz) < v.L + .3 && c.p.y < 1.2) { const px = Math.sign(lx || 1) * 1.32; nx = v.g.position.x + px * Math.cos(a) + lz * Math.sin(a); nz = v.g.position.z - px * Math.sin(a) + lz * Math.cos(a); } }
  c.p.x = nx; c.p.z = nz; if (c.grounded && floor < c.p.y - .3) c.grounded = false;
  if (c.grounded) c.p.y = lerp(c.p.y, floor, 1 - Math.exp(-dt * 22)); else { c.v.y -= 24 * dt; c.p.y += c.v.y * dt; if (c.p.y <= floor && c.v.y <= 0) { c.p.y = floor; c.v.y = 0; c.grounded = true; } }
  c.s = s0; c.d = d0;
}

function follow(dt) {
  const w = S.world, k = S.snap ? 1 : 0;
  if (S.open && S.mode !== 'fade') { // hold on the place while its card is open
    const st = S.open, narrow = innerWidth < 760; if (st.id === 'contact') { const a = w.win.ry; v1.set(0, narrow ? 2.4 : 2.2, narrow ? 6.6 : 5.4).applyAxisAngle(UP, a).add(w.win.pos); v2.set(narrow ? 1.6 : 0, narrow ? .9 : 2.3, -9).applyAxisAngle(UP, a).add(w.win.pos); } else if (st.world === 'flight') { const h = w.path.heading(c.s); v1.set(Math.sin(h + .55) * -5.6, 2.1, Math.cos(h + .55) * -5.6).add(c.p); v2.set(Math.sin(h) * 6, 1.8, Math.cos(h) * 6).add(c.p); } else { const [x, z] = w.path.pos(st.s - 6.5, -4.6), [lx, lz] = w.path.pos(st.s + .4, 11); v1.set(x, 4.3, z); v2.set(lx, 3.7, lz); if (narrow) { const [nx, nz] = w.path.pos(st.s - 5, -8.5); v1.set(nx, 5, nz); } }
    S.shotT = (S.shotT || 0) + dt; v1.x += Math.sin(S.shotT * .25) * .5 * (calm ? 0 : 1); const e = k || 1 - Math.exp(-dt * 2.6); camera.position.lerp(v1, e); S.aim.lerp(v2, e); camera.lookAt(S.aim); return;
  }
  S.free = Math.max(0, (S.free || 0) - dt); if (!S.free && c.speed > 1 && !drag && input.y > -.3) { const d = Math.atan2(Math.sin(c.yaw - S.yaw), Math.cos(c.yaw - S.yaw)); S.yaw += d * (1 - Math.exp(-dt * 1.5)); S.pitch = lerp(S.pitch, .3, 1 - Math.exp(-dt * .8)); }
  const D = S.dist * (innerWidth < 760 ? 1.15 : 1), cp = Math.cos(S.pitch); v2.copy(c.p); v2.y += .92; let f = 1; const dx = -Math.sin(S.yaw) * cp * D, dy = Math.sin(S.pitch) * D + .25, dz = -Math.cos(S.yaw) * cp * D;
  for (let i = 1; i <= 12 && f === 1; i++) { const q = i / 12, x = v2.x + dx * q, y = v2.y + dy * q, z = v2.z + dz * q; for (const o of w.colliders) { if (o.top < y || o.base > y) continue; const ax = x - o.x, az = z - o.z; if (Math.abs(ax * o.c - az * o.s) < o.w + .3 && Math.abs(ax * o.s + az * o.c) < o.d + .3) { f = Math.max(.24, (i - 1) / 12); break; } } }
  S.f = k ? f : lerp(S.f ?? 1, f, 1 - Math.exp(-dt * (f < (S.f ?? 1) ? 16 : 3))); v1.set(v2.x + dx * S.f, v2.y + dy * S.f, v2.z + dz * S.f); const e = k || 1 - Math.exp(-dt * 10); camera.position.lerp(v1, e); v2.y += .25; S.aim.lerp(v2, k || 1 - Math.exp(-dt * 13)); camera.lookAt(S.aim); S.snap = false;
}
S.aim = new THREE.Vector3();

function street(dt) {
  const w = S.world, t = S.t, G = w.id === 'jersey' ? '#ff5a72' : '#ffb02e'; let near = null, best = 3.3;
  for (const m of w.marks) { const done = seen.has(m.st.id), d = Math.hypot(m.x - c.p.x, m.z - c.p.z); m.paw.position.y = 2.25 + Math.sin(t * 2 + m.x) * .12; m.paw.rotation.y = Math.atan2(camera.position.x - m.x, camera.position.z - m.z); m.mat.color.set(done ? '#bfa8ff' : G); m.beam.material.color.set(done ? '#6a4ac0' : G); m.g.visible = S.open !== m.st && S.mode !== 'cine'; m.g.scale.setScalar(1 + Math.sin(t * 2.4) * .03); if (d < best) { best = d; near = m; } }
  if (w.ball) { ballStep(w.ball, dt); if (!w.ball.live && w.ball.m.position.distanceTo(c.p) < 2.1) near = 'ball'; }
  if (S.mode !== 'play' || S.open) near = null; if (near !== S.near) { S.near = near; const p = $('#prompt'); p.hidden = !near; if (near) p.lastElementChild.textContent = near === 'ball' ? 'Take the shot' : near.st.kind === 'gate' ? 'Go to departures' : near.st.kind === 'path' ? 'PATH station' : near.st.kind === 'skills' ? 'Technical skills' : near.st.title === 'Hi, I’m Saumya' ? 'Home' : near.st.title; }
  w.fish.forEach((f, i) => { if (f.on && S.mode === 'play' && Math.abs(f.x - c.p.x) < .85 && Math.abs(f.z - c.p.z) < .85 && Math.abs(f.y - c.p.y - .5) < 1.1) { f.on = false; sound.fish(); const n = w.fish.filter(q => !q.on).length; toast(n === w.fish.length ? 'Every fish on the street. Very full cat.' : `${n} of ${w.fish.length} fish`); } s1.setScalar(f.on ? 1 : 0); w.fishM.setMatrixAt(i, m1.compose(v1.set(f.x, f.y + Math.sin(t * 2 + i) * .1, f.z), q1.setFromEuler(e1.set(0, t * 1.3 + i, 0)), s1)); }); w.fishM.instanceMatrix.needsUpdate = true;
  w.birds.forEach((b, i) => { const d = Math.hypot(b.x - c.p.x, b.z - c.p.z); if (b.fly < 0 && d < 3 + b.r * 1.5 && (c.speed > 1 || c.meow > 0)) { b.fly = 0; b.fa = Math.atan2(b.x - c.p.x, b.z - c.p.z) + (b.r - .5); } let y = b.hy, sc = 1, pitch = Math.sin(t * 5 + b.r * 40) > .55 ? .5 : 0; if (b.fly >= 0) { b.fly += dt; const u = b.fly, back = 9 + b.r * 3, k = u < back / 2 ? u : back - u; const q = Math.max(0, k); y = b.hy + Math.min(9, q * 3.4) ; b.x = b.hx + Math.sin(b.fa) * q * 3.6; b.z = b.hz + Math.cos(b.fa) * q * 3.6; b.a = u < back / 2 ? b.fa : b.fa + Math.PI; sc = 1 + Math.abs(Math.sin(t * 22 + i)) * 2.4; pitch = 0; if (u > back) { b.fly = -1; b.x = b.hx; b.z = b.hz; } } w.birdM.setMatrixAt(i, m1.compose(v1.set(b.x, y, b.z), q1.setFromEuler(e1.set(pitch, b.a, 0)), s1.set(sc * .8, .8, .8))); }); w.birdM.instanceMatrix.needsUpdate = true;
  if (w.walk) { let i = 0; for (const m of w.people) { for (let k = 0; k < m.count; k++, i++) { const q = w.walk[i]; const hx = w.path.pos(q.s, q.d + (q.o || 0)), cd = Math.hypot(hx[0] - c.p.x, hx[1] - c.p.z); q.o = lerp(q.o || 0, cd < 1.5 && S.mode === 'play' ? (q.d + (q.o || 0) > c.d ? .9 : -.9) : 0, 1 - Math.exp(-dt * 3)); q.s += q.v * q.dir * dt; if (q.s > w.sRange[1] + 10) q.s = w.sRange[0] - 10; if (q.s < w.sRange[0] - 10) q.s = w.sRange[1] + 10; const h = w.path.heading(q.s) + (q.dir < 0 ? Math.PI : 0), [x, z] = w.path.pos(q.s, q.d + (q.o || 0)), near = Math.hypot(x - camera.position.x, z - camera.position.z) < 2 || (S.open && S.open.s && Math.abs(q.s - S.open.s + 2) < 11); m.setMatrixAt(k, m1.compose(v1.set(x, w.ground(q.s, q.d), z), q1.setFromEuler(e1.set(0, h, 0)), s1.setScalar(near ? .0001 : q.k))); } m.instanceMatrix.needsUpdate = true; } }
  for (const v of w.cars) { const ds = (c.s - v.s) * v.dir, block = ds > 0 && ds < v.L + 6 && Math.abs(c.d - v.d) < 2.2 && c.p.y < 2; let jam = false; for (const o of w.cars) if (o !== v && o.d === v.d) { const g = (o.s - v.s) * v.dir; if (g > 0 && g < v.L + o.L + 2.5) jam = true; } v.v = lerp(v.v, block || jam ? 0 : v.v0, 1 - Math.exp(-dt * (block || jam ? 5 : 1.2))); v.s += v.v * v.dir * dt; const a = v.a ?? w.sRange[0] - 26, z = v.z ?? w.sRange[1] + (w.id === 'mumbai' ? 2 : 14); if (v.s > z) v.s = a; if (v.s < a) v.s = z; const [x, zz] = w.path.pos(v.s, v.d); v.g.position.set(x, 0, zz); v.g.rotation.y = w.path.heading(v.s) + (v.dir < 0 ? Math.PI : 0); const edge = Math.min(v.s - a, z - v.s), hide = S.open && S.open.s && Math.abs(v.s - S.open.s + 2) < 19; v.k = lerp(v.k ?? 1, hide ? 0 : 1, 1 - Math.exp(-dt * 7)); v.g.scale.setScalar(clamp(Math.min(edge / 5, v.k), .001, 1)); }
  if (w.dets) for (const q of w.dets) { const on = Math.abs(c.s - w.siteS) < 13; q.g.visible = on && S.mode !== 'cine'; if (q.me) q.g.position.set(c.p.x, c.p.y + .75, c.p.z); q.g.rotation.y = Math.atan2(camera.position.x - q.g.position.x, camera.position.z - q.g.position.z); }
  w.update(t, dt, cat);
}

// ── frame ───────────────────────────────────────────────────
const sky_ = w => { w.sky.position.copy(camera.position); if (w.sea) { w.sea.position.x = Math.round(camera.position.x); w.sea.position.z = Math.round(camera.position.z); } };
const shade = p => { key.target.position.set(p.x, 0, p.z); key.position.copy(key.target.position).addScaledVector(key.dir, 60); };
const pinEl = PLACES.map(p => { const b = document.createElement('button'); b.className = 'pin'; b.innerHTML = '<b></b><span></span>'; b.firstChild.textContent = p.name; b.lastChild.textContent = p.where; b.onclick = () => { started(); focusPlace(p); }; $('#pins').append(b); return b; });
function pins(w) {
  camera.updateMatrixWorld(); const f = w.state.focus; PLACES.forEach((p, i) => { v1.copy(p.pin).project(camera); const x = (v1.x * .5 + .5) * innerWidth, y = (-v1.y * .5 + .5) * innerHeight, on = v1.z < 1 && x > 70 && x < innerWidth - 70 && y > 130 && y < innerHeight * .66 && !f; pinEl[i].style.transform = `translate(${x}px,${y}px) translate(-50%,-100%)`; pinEl[i].classList.toggle('on', on); pinEl[i].tabIndex = 0; });
  const cap = w.state.cap && !f ? w.state.cap.name : ''; if ($('#cap').textContent !== cap) $('#cap').textContent = cap;
}
function tick(dt) {
  S.t += dt; U.t.value = S.t; const w = S.world; readInput(); c.meow = Math.max(0, c.meow - dt);
  const narrow = innerWidth < 760, card_ = S.open || S.world.state?.focus, sx = card_ && !narrow ? 215 : 0, sy = card_ && narrow ? innerHeight * .29 : 0; S.shift = lerp(S.shift, sx, 1 - Math.exp(-dt * 4)); S.shiftY = lerp(S.shiftY || 0, sy, 1 - Math.exp(-dt * 4)); camera.setViewOffset(innerWidth, innerHeight, S.shift, S.shiftY, innerWidth, innerHeight);
  if (w.id === 'world') { w.update(S.t, dt, cat, camera, calm, { x: S.px, y: S.py }); key.target.position.set(w.center[0], 0, w.center[1]); key.position.copy(key.target.position).addScaledVector(key.dir, 600); pins(w); $('#says').style.opacity = 0; sky_(w); return; }
  if (w.id === 'tunnel') { const u = w.update(S.t, S.mode === 'flight' ? dt : dt * .3, cat, camera); $('#route').style.left = `${u * 100}%`; if (u > .97 && S.mode === 'flight') landed(); key.target.position.set(0, 0, 0); key.position.copy(key.dir).multiplyScalar(40); sky_(w); return; }
  if (w.id === 'flight') {
    const live = S.mode === 'flight', u = w.update(S.t, live ? dt : dt * .15, cat, live ? input : { x: 0, y: 0 }, camera, (o, n) => { sound.fish(); const li = document.createElement('li'); li.textContent = o.n; const ul = $('#caught'); ul.append(li); while (ul.children.length > 6) ul.firstElementChild.remove(); if (n === w.kites.length) toast('Every single one!'); }, fog.color, hemi, key); $('#route').style.left = `${u * 100}%`; if (u >= 1 && live) landed(); key.target.position.set(0, 0, 0); key.position.copy(key.dir).multiplyScalar(40);
  } else {
    if (S.cine) { const q = S.cine; q.t += dt; q.fn(Math.min(q.t, q.dur)); street(dt); shade(jet.position); if (q.t >= q.dur) { S.cine = null; jet.removeFromParent(); q.done(); } sky_(w); $('#says').style.opacity = 0; return; }
    physics(dt);
    cat.group.position.copy(c.p); cat.group.rotation.set(0, c.yaw, 0); if (S.open && S.open.id !== 'contact' && S.open.world !== 'flight') { const want = w.path.face(S.open.s, 1) + Math.PI + .35; c.yaw += Math.atan2(Math.sin(want - c.yaw), Math.cos(want - c.yaw)) * (1 - Math.exp(-dt * 4)); }
    cat.update(dt, { speed: c.speed, grounded: c.grounded, vy: c.v.y, turn: c.turn, sit: c.sit || S.idle > 6, meow: c.meow > 0, wind: 0 }); cat.group.updateMatrixWorld();
    follow(dt); street(dt); fill.position.set(c.p.x + (camera.position.x - c.p.x) * .4, c.p.y + 2.1, c.p.z + (camera.position.z - c.p.z) * .4);
    v1.copy(S.open ? S.aim : c.p); if (!S.open) v1.add(v2.set(Math.sin(S.yaw) * 9, 0, Math.cos(S.yaw) * 9)); const g = 52 / 2048 * 4; v1.x = Math.round(v1.x / g) * g; v1.z = Math.round(v1.z / g) * g; v1.y = 0; key.target.position.copy(v1); key.position.copy(v1).addScaledVector(key.dir, 60);
  }
  sky_(w);
  const say = $('#says'); if (c.meow > 0 && w.id !== 'flight') { v1.copy(c.p); v1.y += 1.25; v1.project(camera); say.style.transform = `translate(${(v1.x * .5 + .5) * innerWidth + 12}px,${(-v1.y * .5 + .5) * innerHeight - 30}px)`; say.style.opacity = 1; } else say.style.opacity = 0;
}
let ratio = Math.min(devicePixelRatio || 1, touch ? 1.6 : 2), slow = 0, seenF = 0;
function size() { renderer.setPixelRatio(ratio); pipe.size(Math.floor(innerWidth * ratio), Math.floor(innerHeight * ratio)); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < .8 ? 62 : 50; camera.updateProjectionMatrix(); halos.px.value = innerHeight * ratio * .62; }
addEventListener('resize', size); size();
let last = 0; function loop(now) { requestAnimationFrame(loop); const raw = (now - last) / 1000; last = now; const dt = Math.min(.05, raw || .016); tick(dt); pipe.render(scene, camera);
  // drop resolution, then shadows, on machines that can’t keep up
  if (!document.hidden && raw < .5) { seenF++; slow = slow * .96 + raw * .04; if (seenF > 90 && slow > .027) { seenF = 0; if (pipe.tier > 2) { pipe.tier = 2; S.world.sea?.mirror(false); } else if (ratio > .85) { ratio = Math.max(.85, ratio * .8); size(); } else if (pipe.tier > 0) pipe.tier--; else if (key.castShadow) key.castShadow = false; } } }

// ── buttons ─────────────────────────────────────────────────
function show(id) { if (id === 'passport') passport(seen); else resume(); if (!modal()) $('#' + id).showModal(); }
document.addEventListener('click', e => {
  const b = e.target.closest('button,a'); if (e.target.tagName === 'DIALOG') { e.target.close(); return; } if (!b) return; const d = b.dataset;
  if (d.open) show(d.open); else if (d.close !== undefined) b.closest('dialog').close(); else if (d.cert !== undefined) { e.preventDefault(); certificate(+d.cert); } else if (d.go) { $('#passport').close(); go(d.go); } else if (d.act === 'close') close(); else if (d.act === 'next') go(after(S.open).id); else if (d.act === 'board') { close(); fly(); } else if (d.act === 'ride') ride(); else if (d.act === 'map') focusPlace(null); else if (d.act === 'print') print(); else if (d.mode === 'world') showWorld(); else if (d.mode === 'play') play();
});
$('#start').onclick = begin; $('#prompt').onclick = act; $('#land').onclick = () => (S.mode === 'cine' ? skip() : landed()); $('#tjump').onclick = jump; $('#tmeow').onclick = meow; $('#mute').onclick = e => { const on = sound.toggle(), b = e.currentTarget; b.setAttribute('aria-pressed', !on); b.setAttribute('aria-label', on ? 'Turn sound off' : 'Turn sound on'); b.blur(); };

// ── boot ────────────────────────────────────────────────────
(async () => {
  await Promise.race([Promise.all(['800 40px "Baloo 2"', '700 20px "Mukta"', '600 20px "Mukta"'].flatMap(f => [document.fonts.load(f, 'Aa'), document.fonts.load(f, 'मु')])), wait(3500)]).catch(() => {});
  await loadTextures(renderer); const L = new THREE.TextureLoader(); shared.tex.certs = CERTS.map(q => { const t = L.load(q.img); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; });
  const say = async m => { $('#start').textContent = m; await frames(2); };
  await say('Building Mumbai…'); S.worlds.mumbai = make.mumbai(); await say('Building Jersey City…'); S.worlds.jersey = make.jersey(); await say('Building Manhattan…'); S.worlds.newyork = make.newyork(); await say('Raising the sun…');
  enter('world'); uiFor(); save(); tick(.016); pipe.render(scene, camera); await frames(2); document.body.classList.remove('is-loading'); const b = $('#start'); b.disabled = false; b.textContent = 'Start the journey'; $('#hud').hidden = false; requestAnimationFrame(loop);
})();
