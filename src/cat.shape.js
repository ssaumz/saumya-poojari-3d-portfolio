// The shape of the cat, worked out from a distance field. It has no drawing code, so a background worker can grow it while the page stays free.
import { polygonize, smin, smax, cone, egg } from './sdf.js';

const { abs, min, max, hypot, exp } = Math;

// name, parent, rest position (withers at .70, +z is forward)
export const BONES = [
  ['hips', null, 0, .60, -.35], ['spine', 'hips', 0, .615, -.10], ['chest', 'spine', 0, .595, .15], ['neck', 'chest', 0, .665, .34], ['head', 'neck', 0, .80, .485],
  ['t0', 'hips', 0, .645, -.485], ['t1', 't0', 0, .60, -.60], ['t2', 't1', 0, .505, -.685], ['t3', 't2', 0, .415, -.77], ['t4', 't3', 0, .37, -.88], ['t5', 't4', 0, .385, -.99],
];
for (const [s, x] of [['L', 1], ['R', -1]]) BONES.push(
  ['sc' + s, 'chest', .06 * x, .675, .15], ['fu' + s, 'sc' + s, .082 * x, .485, .285], ['fl' + s, 'fu' + s, .088 * x, .345, .185], ['fp' + s, 'fl' + s, .082 * x, .118, .205], ['ft' + s, 'fp' + s, .082 * x, .04, .222],
  ['hu' + s, 'hips', .075 * x, .585, -.345], ['hl' + s, 'hu' + s, .105 * x, .375, -.215], ['hp' + s, 'hl' + s, .09 * x, .185, -.455], ['ht' + s, 'hp' + s, .088 * x, .042, -.405],
);
export const REST = Object.fromEntries(BONES.map(b => [b[0], b.slice(2)]));
export const H = [0, .826, .56]; // H: centre of the skull
// Bone, shape, softness of the join. 'c': tapered limb, 'e': ellipsoid
const PARTS = [
  ['hips', 'e', [0, .575, -.36], [.118, .128, .155], .07], ['hips', 'e', [0, .60, -.22], [.112, .12, .16], .07], ['spine', 'e', [0, .578, -.05], [.122, .128, .19], .08], ['chest', 'e', [0, .558, .15], [.122, .152, .185], .08], ['chest', 'e', [0, .545, .29], [.085, .115, .1], .07],
  ['chest', 'c', [0, .665, .1], [0, .66, .22], .06, .058, .06], ['neck', 'c', [0, .645, .28], [0, .785, .455], .094, .078, .07],
  ['t0', 'c', [0, .635, -.46], [0, .60, -.60], .05, .033, .05], ['t1', 'c', [0, .60, -.60], [0, .505, -.685], .033, .031, .02], ['t2', 'c', [0, .505, -.685], [0, .415, -.77], .031, .03, .02], ['t3', 'c', [0, .415, -.77], [0, .37, -.88], .03, .029, .02], ['t4', 'c', [0, .37, -.88], [0, .385, -.99], .029, .027, .02], ['t5', 'c', [0, .385, -.99], [0, .43, -1.08], .027, .016, .02],
];
for (const [s, x] of [['L', 1], ['R', -1]]) PARTS.push(
  ['sc' + s, 'e', [.082 * x, .58, .2], [.042, .125, .075], .05], ['fu' + s, 'c', [.086 * x, .485, .27], [.09 * x, .355, .19], .066, .05, .045], ['fl' + s, 'c', [.09 * x, .35, .188], [.083 * x, .13, .204], .046, .029, .025], ['fp' + s, 'c', [.082 * x, .118, .205], [.082 * x, .05, .215], .029, .031, .02], ['ft' + s, 'e', [.082 * x, .034, .238], [.038, .031, .05], .016],
  ['hu' + s, 'e', [.082 * x, .5, -.3], [.058, .135, .125], .055], ['hu' + s, 'c', [.09 * x, .5, -.29], [.104 * x, .385, -.225], .085, .056, .04], ['hl' + s, 'c', [.104 * x, .375, -.225], [.09 * x, .2, -.44], .054, .027, .03], ['hp' + s, 'c', [.09 * x, .188, -.452], [.088 * x, .06, -.415], .026, .027, .015], ['ht' + s, 'e', [.088 * x, .034, -.375], [.036, .03, .055], .016],
  ...[-.026, -.009, .009, .026].flatMap(d => [['ft' + s, 'c', [.082 * x + d, .028, .262 - abs(d) * .3], [.082 * x + d * 1.12, .022, .284 - abs(d) * .55], .0165, .0145, .006], ['ht' + s, 'c', [.088 * x + d, .027, -.348 - abs(d) * .3], [.088 * x + d * 1.12, .021, -.324 - abs(d) * .55], .016, .014, .006]]),
);
const part = (p, x, y, z) => (p[1] === 'e' ? egg(x, y, z, p[2], p[3]) : cone(x, y, z, p[2], p[3], p[4], p[5])), soft = p => p[p.length - 1];
function skull(x, y, z) {
  const X = abs(x), Y = y - H[1], Z = z - H[2]; let d = egg(X, Y, Z, [0, .008, -.02], [.086, .076, .098]);
  d = smin(d, egg(X, Y, Z, [.02, .04, .045], [.048, .034, .045]), .03); d = smin(d, egg(X, Y, Z, [.057, -.016, .036], [.03, .038, .046]), .035); d = smin(d, egg(X, Y, Z, [0, -.04, .04], [.052, .036, .07]), .035); // brow, cheekbones, jaw
  d = smax(d, -(hypot(X - .058, Y - .016, Z - .093) - .024), .02); d = smin(d, cone(X, Y, Z, [0, .018, .07], [0, -.01, .126], .03, .0185), .025); // eye sockets, bridge of the nose
  d = smin(d, egg(X, Y, Z, [.018, -.031, .112], [.0215, .0185, .026]), .012); return smin(d, egg(X, Y, Z, [0, -.053, .1], [.017, .014, .02]), .014); // whisker pads, chin
}
function field(x, y, z) { let d = z > .4 && y > .66 ? skull(x, y, z) : 9; if (z > .4 && y > .66) d = smin(d, part(PARTS[6], x, y, z), .05); for (let i = 0; i < PARTS.length; i++) { if (d < 9 && i === 6 && z > .4) continue; const p = PARTS[i]; d = d === 9 ? part(p, x, y, z) : smin(d, part(p, x, y, z), soft(p)); } return d; }

// fine: 1 for the full mesh. A phone, where the cat is a thumb high, takes one with half the triangles
export function grow(fine = 1) {
  const index = Object.fromEntries(BONES.map((b, i) => [b[0], i]));
  const cut = (x, y, z) => (z - .43) * .8 + (y - .74) * .6; // the head is meshed finer, and the two halves overlap in the neck
  const body = polygonize((x, y, z) => max(field(x, y, z), cut(x, y, z) - .012), [-.26, -.03, -1.13], [.26, .86, .56], .0172 / fine), head = polygonize((x, y, z) => max(field(x, y, z), -cut(x, y, z)), [-.15, .62, .33], [.15, .95, .74], .0098 / fine);
  const pos = [...body.pos, ...head.pos], nor = [...body.nor, ...head.nor], off = body.pos.length / 3, idx = [...body.idx, ...head.idx.map(i => i + off)], si = [], sw = [];
  for (let v = 0; v < pos.length; v += 3) {
    const [x, y, z] = [pos[v], pos[v + 1], pos[v + 2]], w = {}; let m = 9; const D = PARTS.map(p => { const d = part(p, x, y, z); m = min(m, d); return d; }), hd = z > .36 && y > .64 ? skull(x, y, z) : 9; m = min(m, hd);
    PARTS.forEach((p, i) => { w[p[0]] = max(w[p[0]] || 0, exp(-(D[i] - m) / .026)); }); if (hd < 9) w.head = exp(-(hd - m) / .02); for (const s of 'LR') if ((s === 'L') !== (x > 0)) for (const n of ['sc', 'fu', 'fl', 'fp', 'ft', 'hu', 'hl', 'hp', 'ht']) w[n + s] *= .02;
    const top = Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((s, q) => s + q[1], 0); for (let q = 0; q < 4; q++) { si.push(index[top[q][0]]); sw.push(top[q][1] / sum); }
  }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), idx: new Uint32Array(idx), si: new Uint16Array(si), sw: new Float32Array(sw) };
}
