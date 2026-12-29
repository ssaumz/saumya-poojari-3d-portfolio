// How one scene gives way to the next. Nothing is ever cut: the last picture stays on screen and melts into the new scene (melt), a haze in
// the light of the place ahead hides what is still being built (veil), and the camera itself makes the journey (move).
import * as THREE from './three.js';
const ease = u => u * u * (3 - 2 * u), hex = new THREE.Color(), p = new THREE.Vector3(), q = new THREE.Quaternion();

export class Passage {
  constructor(pipe, camera, calm) { Object.assign(this, { pipe, camera, calm, old: null, haze: null, trip: null, base: { p: new THREE.Vector3(), q: new THREE.Quaternion() } }); }
  // keeps what is on screen now. It stays until melt
  freeze() { this.pipe.hold(); this.old = { t: 0, dur: 0, push: 0 }; }
  melt(dur = .9, push = .05) { if (this.calm) { dur = Math.min(dur, .35); push = 0; } if (!this.old || this.old.dur) this.freeze(); Object.assign(this.old, { t: 0, dur, push }); }
  veil(to, dur, color) { const v = this.pipe.out.u.veil.value; if (color) { const n = hex.set(color).getHex(); v.set((n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255, v.w); } this.haze?.done(); if (!dur) { v.w = to; this.haze = null; return Promise.resolve(); } return new Promise(done => { this.haze = { from: v.w, to, t: 0, dur, done }; }); }
  get blind() { return this.pipe.out.u.veil.value.w > .999 && !this.haze && !this.old; }
  // out: from the normal view to `pose`. in: from `pose` to the normal view, which may itself be moving. high: how late the height follows
  move(way, dur, pose, high = 1.7) { this.trip = this.calm || !pose ? null : { way, dur, pose, high, t: 0 }; }
  // before the scene moves the camera, give it back the view it left
  before() { if (this.moved) { this.camera.position.copy(this.base.p); this.camera.quaternion.copy(this.base.q); this.moved = false; } }
  after(dt) {
    const u = this.pipe.out.u, C = this.camera; if (this.haze) { const h = this.haze; h.t += dt; const k = Math.min(1, h.t / h.dur); u.veil.value.w = h.from + (h.to - h.from) * ease(k); if (k === 1) { this.haze = null; h.done(); } }
    if (this.old) { const o = this.old; if (o.dur) o.t += dt; const k = o.dur ? Math.min(1, o.t / o.dur) : 0; u.old.value = 1 - ease(k); u.push.value = o.push * k; if (k === 1) { this.old = null; this.pipe.letGo(); } }
    const m = this.trip; if (!m) return; m.t += dt; const k = Math.min(1, m.t / m.dur); if (m.way === 'in' && k === 1) { this.trip = null; return; }
    this.base.p.copy(C.position); this.base.q.copy(C.quaternion); this.moved = true; if (typeof m.pose === 'function') m.pose = m.pose(C);
    const e = m.way === 'out' ? k ** 2.2 * (1.6 - .6 * k) : (1 - k) ** 3 * (1 + 3 * k * .6), flat = 1 - (1 - e) ** 1.5, up = e ** m.high; p.lerpVectors(this.base.p, m.pose.p, flat); p.y = this.base.p.y + (m.pose.p.y - this.base.p.y) * up; C.position.copy(p); C.quaternion.copy(q.slerpQuaternions(this.base.q, m.pose.q, ease(e))); C.updateMatrixWorld();
  }
}
const m4 = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);
export const pose = (from, to, mat) => { const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to); if (mat) { a.applyMatrix4(mat); b.applyMatrix4(mat); } return { p: a, q: new THREE.Quaternion().setFromRotationMatrix(m4.lookAt(a, b, UP)) }; };
