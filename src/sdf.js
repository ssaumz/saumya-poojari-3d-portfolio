// Turns a distance field (negative inside) into a smooth mesh. The cat, the people and the cars all grow from fields like this.
const { sqrt, min, max, abs, hypot } = Math;

// Surface nets. Space is scanned in blocks, and blocks the surface cannot reach are skipped.
export function polygonize(field, lo, hi, h) {
  const n = [0, 1, 2].map(a => Math.ceil((hi[a] - lo[a]) / h / 4) * 4), X = n[0] + 1, Y = n[1] + 1, Z = n[2] + 1, f = new Float32Array(X * Y * Z).fill(1), id = (i, j, k) => i + X * (j + Y * k), reach = h * 4 * .87 + h * 1.6;
  for (let c = 0; c < n[2]; c += 4) for (let b = 0; b < n[1]; b += 4) for (let a = 0; a < n[0]; a += 4) {
    const d = field(lo[0] + (a + 2) * h, lo[1] + (b + 2) * h, lo[2] + (c + 2) * h);
    if (abs(d) > reach * 1.35) { if (d < 0) for (let k = c; k <= c + 4; k++) for (let j = b; j <= b + 4; j++) for (let i = a; i <= a + 4; i++) { const q = id(i, j, k); if (f[q] === 1) f[q] = -1; } continue; }
    for (let k = c; k <= c + 4; k++) for (let j = b; j <= b + 4; j++) for (let i = a; i <= a + 4; i++) { const q = id(i, j, k); if (f[q] === 1 || f[q] === -1) f[q] = field(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h); }
  }
  const vid = new Int32Array(X * Y * Z).fill(-1), pos = [], idx = [], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], c = new Float32Array(8);
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) {
    let s = 0; for (let q = 0; q < 8; q++) { c[q] = f[id(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]; if (c[q] < 0) s++; } if (!s || s === 8) continue;
    let m = 0, x = 0, y = 0, z = 0; for (const [a, b] of E) if (c[a] < 0 !== c[b] < 0) { const t = c[a] / (c[a] - c[b]); x += (a & 1) + t * ((b & 1) - (a & 1)); y += (a >> 1 & 1) + t * ((b >> 1 & 1) - (a >> 1 & 1)); z += (a >> 2) + t * ((b >> 2) - (a >> 2)); m++; }
    vid[id(i, j, k)] = pos.length / 3; pos.push(lo[0] + (i + x / m) * h, lo[1] + (j + y / m) * h, lo[2] + (k + z / m) * h);
  }
  const quad = (p, q, r, s, flip) => { if (p < 0 || q < 0 || r < 0 || s < 0) return; flip ? idx.push(p, r, q, p, s, r) : idx.push(p, q, r, p, r, s); };
  for (let k = 1; k < n[2]; k++) for (let j = 1; j < n[1]; j++) for (let i = 1; i < n[0]; i++) {
    const a = f[id(i, j, k)] < 0;
    if (a !== f[id(i + 1, j, k)] < 0) quad(vid[id(i, j - 1, k - 1)], vid[id(i, j, k - 1)], vid[id(i, j, k)], vid[id(i, j - 1, k)], !a);
    if (a !== f[id(i, j + 1, k)] < 0) quad(vid[id(i - 1, j, k - 1)], vid[id(i - 1, j, k)], vid[id(i, j, k)], vid[id(i, j, k - 1)], !a);
    if (a !== f[id(i, j, k + 1)] < 0) quad(vid[id(i - 1, j - 1, k)], vid[id(i, j - 1, k)], vid[id(i, j, k)], vid[id(i - 1, j, k)], !a);
  }
  const nor = new Float32Array(pos.length), e = h * .35;
  for (let v = 0; v < pos.length; v += 3) { const x = pos[v], y = pos[v + 1], z = pos[v + 2], a = field(x + e, y, z) - field(x - e, y, z), b = field(x, y + e, z) - field(x, y - e, z), g = field(x, y, z + e) - field(x, y, z - e), l = hypot(a, b, g) || 1; nor[v] = a / l; nor[v + 1] = b / l; nor[v + 2] = g / l; }
  return { pos, nor, idx };
}
// distance shapes. smin joins two softly over a distance k
export const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; }, smax = (a, b, k) => -smin(-a, -b, k);
export function cone(x, y, z, a, b, ra, rb) { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2], t = max(0, min(1, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz))), X = px - bx * t, Y = py - by * t, Z = pz - bz * t; return sqrt(X * X + Y * Y + Z * Z) - (ra + (rb - ra) * t); }
export function egg(x, y, z, c, r) { const X = (x - c[0]) / r[0], Y = (y - c[1]) / r[1], Z = (z - c[2]) / r[2], k = sqrt(X * X + Y * Y + Z * Z), X2 = X / r[0], Y2 = Y / r[1], Z2 = Z / r[2], q = sqrt(X2 * X2 + Y2 * Y2 + Z2 * Z2); return q < 1e-6 ? -min(r[0], r[1], r[2]) : k * (k - 1) / q; }
const h3 = (x, y, z) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
export function noise(x, y, z) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), s = t => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j), w = s(z - k), l = (a, b, t) => a + (b - a) * t; return l(l(l(h3(i, j, k), h3(i + 1, j, k), u), l(h3(i, j + 1, k), h3(i + 1, j + 1, k), u), v), l(l(h3(i, j, k + 1), h3(i + 1, j, k + 1), u), l(h3(i, j + 1, k + 1), h3(i + 1, j + 1, k + 1), u), v), w) - .5; }
