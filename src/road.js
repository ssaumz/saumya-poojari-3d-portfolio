// Streets: a carriageway with a crown and gutters, raised curbs that dip at crossings, pavements, side streets,
// and markings painted into the asphalt by the shader so they wear, crack and get wet with it.
import * as THREE from './three.js';
import { surface, LAYER } from './materials.js';
import { lerp, clamp, smooth, halos, drop, phone as PHONE } from './kit.js';

const V4 = (n, a) => Array.from({ length: n }, (_, i) => new THREE.Vector4(...(a[i] || [1e6, 1e6, 0, 0]))), COL = (n, a) => Array.from({ length: n }, (_, i) => new THREE.Color(a[i] || '#fff')), NL = 9, NX = 8, NM = 6, NT = 6;

// spec: lines [d, half width, dash length or 0, gap] + colours, crossings [s, half depth, d0, d1], mouths [s0, s1, d0, d1],
// stops [s, d0, d1], lanes [lane centres], paint [[d0, d1, s0, s1], colour], slab [across, along], tone, snow, wear
export function roadMaterial(o) {
  const base = surface(), m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, envMapIntensity: 1 }), X = o.mirror;
  const u = { rLine: { value: V4(NL, o.lines.map(l => l.slice(0, 4))) }, rLineS: { value: V4(NL, o.lines.map(l => [...(l[5] || [-1e5, 1e5]), 0, 0])) }, rLineC: { value: COL(NL, o.lines.map(l => l[4])) }, rCross: { value: V4(NX, o.crossings || []) }, rMouth: { value: V4(NM, o.mouths || []) }, rStop: { value: V4(NX, o.stops || []) }, rLane: { value: Array.from({ length: NT }, (_, i) => o.lanes[i] ?? 1e5) }, rPaint: { value: V4(3, (o.paint || []).map(p => p[0])) }, rPaintC: { value: COL(3, (o.paint || []).map(p => p[1])) }, rSlab: { value: new THREE.Vector2(...(o.slab || [0, 0])) }, rSnow: { value: o.snow || 0 }, rWear: { value: o.wear ?? .5 }, rBar: { value: new THREE.Vector2(...(o.bars || [.6, 1.2])) }, rOn: { value: 1 } };
  if (X) Object.assign(u, { rMir: X.material.uniforms.tDiffuse, rMat: X.material.uniforms.textureMatrix });
  m.onBeforeCompile = s => {
    base.onBeforeCompile(s); Object.assign(s.uniforms, u); if (X) s.vertexShader = 'uniform mat4 rMat;varying vec4 vMir;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvMir=rMat*vec4(position.x,-position.z,0.,1.);');
    s.fragmentShader = `uniform vec4 rLine[${NL}],rLineS[${NL}],rCross[${NX}],rMouth[${NM}],rStop[${NX}],rPaint[3];uniform vec3 rLineC[${NL}],rPaintC[3];uniform float rLane[${NT}],rSnow,rWear;uniform vec2 rSlab,rBar;${X ? 'uniform sampler2D rMir;uniform float rOn;varying vec4 vMir;' : ''}\nfloat band(float x,float h,float w){return smoothstep(h+w,h-w,abs(x));}\n` + s.fragmentShader.replace('/*ROAD*/', `
      if(vUp>.5){float D=vA.x,S=vA.y;vec2 fw=fwidth(vA)*.7+.002;float n1=texture(tD,vec3(vA*.021,14.)).r,n2=texture(tD,vec3(vA*.13+.3,14.)).b,n3=texture(tD,vec3(vA*vec2(.7,.55),14.)).r;
      if(k==4){
        float track=0.,oil=0.;for(int i=0;i<${NT};i++){float x=D-rLane[i];track+=exp(-pow((abs(x)-.78)/.3,2.));oil+=exp(-pow(x/.24,2.));}
        diffuseColor.rgb*=mix(.74,1.24,n1)*(1.-.13*track)*(1.-.2*oil*smoothstep(.42,.6,n2));gRough-=.07*track;dry+=.05*track;
        // trench cuts and patches: a darker rectangle with a sealed edge
        vec2 cell=vec2(3.1,8.5),c=floor(vA/cell),f=(fract(vA/cell)-.5)*cell;float h=h2(c+3.7);if(h<.24){vec2 hs=vec2(.45+1.*h2(c+9.),.7+2.8*h2(c+21.)),q=abs(f-(vec2(h2(c+31.),h2(c+43.))-.5)*(cell-2.*hs)*.8)-hs;float e=max(q.x,q.y),in_=smoothstep(fw.x,-fw.x,e);diffuseColor.rgb*=mix(1.,mix(.68,1.14,step(.12,h)),in_);float seam=band(e,.022,fw.x)*(.6+.4*n3);diffuseColor.rgb*=1.-.6*seam;gRough=mix(gRough,.42,seam);gNS*=1.-.4*in_;}
        // cracks sealed with tar, and joints between lanes
        float wob=(texture(tD,vec3(S*.043,D*.031,14.)).r-.5)*1.7,cr=band(fract((D+wob)/3.4)*3.4-1.7,.012+.012*n3,fw.x)*step(.46,texture(tD,vec3(S*.011,floor((D+wob)/3.4)*.37,14.)).r);float wc=(texture(tD,vec3(D*.05,S*.03,14.)).r-.5)*2.2,cc=band(fract((S+wc)/17.)*17.-8.5,.011+.014*n3,fw.y);float tar=max(cr,cc)*(1.-smoothstep(28.,60.,vViewPosition.z));diffuseColor.rgb*=1.-.55*tar;gRough=mix(gRough,.62,tar);
        // paint
        vec3 pc=vec3(0.);float pa=0.;
        for(int i=0;i<3;i++){vec4 q=rPaint[i];float a=smoothstep(q.x-fw.x,q.x+fw.x,D)*smoothstep(q.y+fw.x,q.y-fw.x,D)*step(q.z,S)*step(S,q.w);pc=mix(pc,rPaintC[i],a);pa=max(pa,a*.82);}
        for(int i=0;i<${NL};i++){vec4 q=rLine[i];if(S<rLineS[i].x||S>rLineS[i].y)continue;float a=band(D-q.x,q.y,fw.x);if(q.z>0.){float p=q.z+q.w,y=mod(S,p);a*=smoothstep(0.,fw.y*2.,y)*smoothstep(q.z,q.z-fw.y*2.,y);}pc=mix(pc,rLineC[i],a);pa=max(pa,a);}
        for(int i=0;i<${NX};i++){vec4 q=rCross[i];float y=abs(S-q.x);if(y<q.y+4.){float in_=smoothstep(q.z-.02,q.z+.02,D)*smoothstep(q.w+.02,q.w-.02,D);float clear_=smoothstep(q.y+1.1,q.y+1.,y)*in_;pa*=1.-clear_;float bar=band(mod(D-q.z,rBar.y)-rBar.x*.5-.12,rBar.x*.5,fw.x)*smoothstep(q.y+fw.y,q.y-fw.y,y)*in_;pc=mix(pc,vec3(.8),bar);pa=max(pa,bar);}
          vec4 t=rStop[i];float a=band(S-t.x,.2,fw.y)*step(t.y,D)*step(D,t.z);pc=mix(pc,vec3(.8),a);pa=max(pa,a);}
        for(int i=0;i<${NM};i++){vec4 q=rMouth[i];if(S>q.x-.2&&S<q.y+.2){float y=smoothstep(q.z-fw.x,q.z+fw.x,D)*smoothstep(q.w+fw.x,q.w-fw.x,D),bar=band(mod(S-q.x,rBar.y)-rBar.x*.5-.12,rBar.x*.5,fw.y)*y;pa*=1.-step(min(q.z,q.w)-.6,D)*step(D,max(q.z,q.w)+.6)*0.;pc=mix(pc,vec3(.8),bar);pa=max(pa,bar);}}
        float worn=smoothstep(rWear*.62,rWear*.62+.3,n3*.62+n2*.5-.10*track);pa*=mix(worn,.55,smoothstep(16.,50.,vViewPosition.z)*.6)*(1.-.75*tar);diffuseColor.rgb=mix(diffuseColor.rgb,pc*(.72+.5*(d.r-.3)),pa*.9);gRough=mix(gRough,.58,pa*.6);gNS*=1.-.35*pa;
        if(rSnow>.01){float sl=smoothstep(.45,.8,n2*.55+n1*.35+(1.-min(1.,track*1.2))*.22-.06)*rSnow;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.50,.52,.57)*(.75+.5*d.r),sl*.6);gRough=mix(gRough,.55,sl*.5);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.35+.02,.35*rSnow);}
      }else if(k==5||k==1||k==7||k==18){
        float tone_=1.;if(rSlab.x>0.&&k!=7){vec2 q=vA/rSlab,cc2=floor(q),ff=(fract(q)-.5)*rSlab;vec2 ed=rSlab*.5-abs(ff);float jt=smoothstep(.016+fw.x,.004,min(ed.x,ed.y));float hh=h2(cc2+11.);tone_*=.86+.24*hh;diffuseColor.rgb*=1.-.55*jt*(1.-smoothstep(18.,40.,vViewPosition.z));if(hh>.94)diffuseColor.rgb*=vec3(.78,.8,.84);}
        float gum=smoothstep(.055,.035,length(fract(vA*.9)-vec2(h2(floor(vA*.9)),h2(floor(vA*.9)+7.))*.8-.1)/.9)*step(.62,h2(floor(vA*.9)+3.));diffuseColor.rgb*=tone_*mix(.78,1.18,n1)*(1.-.28*smoothstep(.56,.72,n2))*(1.-.3*gum);
      }}`);
    if (X) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `{vec3 vv=normalize(vViewPosition);float nv=clamp(dot(vv,normalize(vNormal)),0.,1.),fr=.05+.95*pow(1.-nv,4.5);if(vUp>.5&&uWet>.05&&vMat<5.5){vec2 mu=vMir.xy/vMir.w+(normal.xy-normalize(vNormal).xy)*vec2(.05,.12)*(1.-gPud*.85);vec3 c=vec3(0.);float sp=mix(.045,.006,gPud),dj=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5;for(int i=0;i<${PHONE ? 3 : 6};i++){float q=${PHONE ? 'float(i)-1.+dj*.8' : '(float(i)-2.5+dj)/2.5'};c+=min(texture2D(rMir,clamp(mu+vec2(q*sp*.14,q*sp),.002,.998)).rgb,vec3(4.));}outgoingLight+=c/${PHONE ? 3 : 6}.*fr*mix(.42,1.05,gPud)*uWet*rOn;}}\n#include <opaque_fragment>`).replace('gl_FragColor.a=1.-uMirror*(', 'gl_FragColor.a=1.-(vUp>.5?0.:uMirror)*(');
  };
  m.on = u.rOn; m.wet = !!X; m.customProgramCacheKey = () => 'road' + (X ? 1 : 0); return m;
}

export class Road {
  // sec(s): { l, r, L, R } curb and building lines. sides: [{ s, w, q }] side streets: centre, half width, side (+1 or -1)
  constructor(P, o) { Object.assign(this, { H: .15, crown: .05, R: 2.6, sides: [], ramps: [], medians: [], lot: 40, rough: 0, ...o }); this.P = P; }
  curb(s, q) { const c = this.sec(s), b = q > 0 ? c.r : -c.l; let e = b; for (const m of this.sides) if (m.q === q) { const g = Math.abs(s - m.s) - m.w; if (g <= 0) return { d: b + this.R, open: m }; if (g < this.R) e = b + this.R - Math.sqrt(Math.max(0, this.R * this.R - (this.R - g) ** 2)); } return { d: e, base: b }; }
  dip(s) { let k = 0; for (const c of this.ramps) k = Math.max(k, 1 - smooth(1, 1.9, Math.abs(s - c))); return k; }
  // height of the ground under a paw, a shoe or a tyre
  height(s, d) {
    const q = d >= this.mid(s) ? 1 : -1, x = Math.abs(d), c = this.curb(s, q), sg = q > 0 ? d : -d; for (const [a, b, s0, s1] of this.medians) if (d > a && d < b && s > s0 && s < s1) return .2;
    if (c.open || sg < c.d) return this.roadY(s, d); const h = lerp(this.H, .02, this.dip(s)); return lerp(h, this.H, smooth(0, 1.5, sg - c.d)) - .01; }
  mid(s) { const c = this.sec(s); return (c.l + c.r) / 2; }
  roadY(s, d) { const c = this.sec(s), m = (c.l + c.r) / 2, w = (c.r - c.l) / 2, t = clamp(Math.abs(d - m) / w, 0, 1); return this.crown * (1 - t * t); }
  build(mat) {
    const { P } = this, p = [], n = [], col = [], uv = [], mt = [], idx = [], C = new THREE.Color(), S = new Set(), add = v => { if (v >= this.s0 && v <= this.s1) S.add(+v.toFixed(3)); };
    for (let s = this.s0; s < this.s1; s += 2) add(s); add(this.s1); for (const m of this.sides) for (const e of [-1, 1]) for (let k = 0; k <= 9; k++) { const a = k / 9 * Math.PI / 2; add(m.s + e * (m.w + this.R * (1 - Math.sin(a)))); add(m.s + e * (m.w + .001)); add(m.s + e * (m.w - .001)); } for (const r of this.ramps) for (const k of [-1.9, -1.5, -1, 0, 1, 1.5, 1.9]) add(r + k); for (const b of this.breaks || []) add(b);
    const list = [...S].sort((a, b) => a - b), rnd = (a, b) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };
    // one quad between two cross-sections; a and b are [d, y] pairs, inner then outer
    const quad = (s0, s1, a0, b0, a1, b1, layer, c, k0 = 1, k1 = 1) => {
      const base = p.length / 3, pts = [[s0, a0, k0], [s0, b0, k1], [s1, b1, k1], [s1, a1, k0]], W = pts.map(([s, [d, y]]) => { const [x, z] = P.pos(s, d); return [x, y, z]; }); let nx = (W[1][1] - W[0][1]) * (W[3][2] - W[0][2]) - (W[1][2] - W[0][2]) * (W[3][1] - W[0][1]), ny = (W[1][2] - W[0][2]) * (W[3][0] - W[0][0]) - (W[1][0] - W[0][0]) * (W[3][2] - W[0][2]), nz = (W[1][0] - W[0][0]) * (W[3][1] - W[0][1]) - (W[1][1] - W[0][1]) * (W[3][0] - W[0][0]); const l = Math.hypot(nx, ny, nz) || 1, f = ny < -1e-6 || (Math.abs(ny) < 1e-6 && 0) ? -1 : 1; if (l < 1e-9) return; nx *= f / l; ny *= f / l; nz *= f / l; C.set(c);
      W.forEach((w, i) => { p.push(...w); n.push(nx, ny, nz); col.push(C.r * pts[i][2], C.g * pts[i][2], C.b * pts[i][2]); const up = Math.abs(ny) > .5; uv.push(up ? pts[i][1][0] : pts[i][0], up ? pts[i][0] : w[1]); mt.push(LAYER[layer]); }); f > 0 ? idx.push(base, base + 1, base + 2, base, base + 2, base + 3) : idx.push(base, base + 2, base + 1, base, base + 3, base + 2); };
    const { asphalt = '#3c3d42', pave = '#8d8a86', paveMat = 'concrete', curbC = () => '#96938e', gutter = '#77756f', lotC = '#6a6a6a', lotMat = 'concrete', edgeMat, edgeC } = this.look;
    for (let i = 1; i < list.length; i++) {
      const s0 = list[i - 1], s1 = list[i], sm = (s0 + s1) / 2; if (s1 - s0 < .0008) continue; const m0 = this.mid(s0), m1 = this.mid(s1);
      for (const q of [1, -1]) {
        const c = this.curb(sm, q), e0 = c.open ? this.curb(sm, q).d : this.curb(s0, q).open ? c.base + this.R : this.curb(s0, q).d, e1 = c.open ? e0 : this.curb(s1, q).open ? c.base + this.R : this.curb(s1, q).d, G = .4, N = 5, y = (s, d) => this.roadY(s, d);
        for (let k = 0; k < N; k++) { const t0 = k / N, t1 = (k + 1) / N, I0 = q * (e0 - (c.open ? 0 : G)), I1 = q * (e1 - (c.open ? 0 : G)), a0 = lerp(m0, I0, t0), b0 = lerp(m0, I0, t1), a1 = lerp(m1, I1, t0), b1 = lerp(m1, I1, t1); quad(s0, s1, [a0, y(s0, a0)], [b0, y(s0, b0)], [a1, y(s1, a1)], [b1, y(s1, b1)], 'asphalt', asphalt); }
        const sc = this.sec(sm), out = q > 0 ? sc.R : -sc.L; if (c.open) continue;
        const h0 = lerp(this.H, .02, this.dip(s0)), h1 = lerp(this.H, .02, this.dip(s1)), at = (e, d, h, s) => lerp(h, this.H, smooth(0, 1.5, d - e)) + (this.rough ? (rnd(Math.round(d * 2), Math.round(s * 2)) - .5) * this.rough : 0); // uneven, but neighbours share their edge
        quad(s0, s1, [q * (e0 - G), y(s0, q * (e0 - G))], [q * (e0 - .015), -.012], [q * (e1 - G), y(s1, q * (e1 - G))], [q * (e1 - .015), -.012], 'concrete', gutter, .92, .5);
        const cc = curbC(sm, q); quad(s0, s1, [q * (e0 - .015), -.014], [q * e0, h0 + .012], [q * (e1 - .015), -.014], [q * e1, h1 + .012], this.look.curbMat || 'stone', cc, .5, 1); quad(s0, s1, [q * e0, h0 + .012], [q * (e0 + .16), h0 + .008], [q * e1, h1 + .012], [q * (e1 + .16), h1 + .008], this.look.curbMat || 'stone', cc);
        const pc = typeof pave === 'function' ? pave(sm, q) : pave, pm = typeof paveMat === 'function' ? paveMat(sm, q) : paveMat; let d0 = e0 + .16, d1 = e1 + .16; for (const w of [.45, .9, 1.5, 9e9]) { const x0 = Math.min(out, w > 9 ? out : e0 + w), x1 = Math.min(out, w > 9 ? out : e1 + w); if (x0 > d0 + .01 || x1 > d1 + .01) quad(s0, s1, [q * d0, at(e0, d0, h0, s0) - .01], [q * x0, at(e0, x0, h0, s0) - .01], [q * d1, at(e1, d1, h1, s1) - .01], [q * x1, at(e1, x1, h1, s1) - .01], pm, pc); d0 = x0; d1 = x1; }
        const lot = q > 0 ? this.lot : sc.lotL ?? this.lot; if (lot > out) quad(s0, s1, [q * out, .12], [q * lot, .12], [q * out, .12], [q * lot, .12], lotMat, lotC);
      }
    }
    // side streets run off to the edge of the block
    for (const m of this.sides) { const b0 = Math.abs(this.sec(m.s)[m.q > 0 ? 'r' : 'l']) + this.R, end = m.end || this.lot, step = 6; for (let d = b0; d < end; d += step) { const e = Math.min(end, d + step), a = m.s - m.w, b = m.s + m.w, r0 = d === b0 ? this.roadY(m.s, m.q * d) : .0; const strip = (sa, sb, ya, yb, layer, c, k0, k1) => quad(sa, sb, [m.q * d, ya], [m.q * e, ya], [m.q * d, yb], [m.q * e, yb], layer, c, k0, k1); strip(a + .015, b - .015, r0, r0, 'asphalt', asphalt); for (const [x, g] of [[a, 1], [b, -1]]) { const cc = curbC(m.s, m.q); quad(Math.min(x, x + g * .015), Math.max(x, x + g * .015), [m.q * d, g > 0 ? this.H + .01 : -.01], [m.q * e, g > 0 ? this.H + .01 : -.01], [m.q * d, g > 0 ? -.01 : this.H + .01], [m.q * e, g > 0 ? -.01 : this.H + .01], this.look.curbMat || 'stone', cc); quad(Math.min(x, x - g * .16), Math.max(x, x - g * .16), [m.q * d, this.H + .01], [m.q * e, this.H + .01], [m.q * d, this.H + .01], [m.q * e, this.H + .01], this.look.curbMat || 'stone', cc); } } }
    const g = new THREE.BufferGeometry(), F = (k, a, z) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, z).onUpload(drop)); F('position', p, 3); F('normal', n, 3); F('color', col, 3); F('auv', uv, 2); F('mat', mt, 1); g.setIndex(idx); g.computeBoundingSphere(); const o = new THREE.Mesh(g, mat); o.receiveShadow = true; if (!mat.wet) o.layers.enable(1); return o;
  }
  // cast-iron covers and storm drains, set flush with the surface
  covers(b, list) { for (const [s, d, kind] of list) this.P.along(b, s, d, this.roadY(s, d), () => { if (kind === 'drain') { b.box(0, -.02, 0, .5, .03, .8, '#25262a', { mat: 'metal', flat: true }); for (let k = 0; k < 7; k++) b.box(0, .008, -.33 + k * .11, .44, .01, .045, '#4d4f55', { mat: 'metal', flat: true }); } else { b.cyl(0, -.02, 0, .4, .028, '#3b3c40', { mat: 'metal', n: 26, flat: true }); b.cyl(0, .0, 0, .33, .014, '#54555a', { mat: 'metal', n: 26, flat: true }); for (let k = 0; k < 5; k++) b.box((k - 2) * .11, .013, 0, .045, .006, .5 - Math.abs(k - 2) * .09, '#3a3b3f', { mat: 'metal', flat: true }); } }); }
}

// Traffic signals: the poles are part of the street, the lit lenses are one instanced mesh that follows the cycle
export class Signals {
  constructor(walk = ['#f4f2ea', '#ff7a1c']) { this.heads = []; this.stops = []; this.feet = []; this.walk = walk; }
  // call inside the builder where a head hangs; group 0 is the main street, 1 the cross street
  head(b, x, y, z, ry, node, group = 0, c = '#1c1d20') {
    b.at(x, y, z, ry, () => { b.as('paint', () => { b.box(0, -.55, 0, .34, 1.1, .24, c, { flat: true }); for (let k = 0; k < 3; k++) { b.cyl(0, .3 - k * .34 - .12, .16, .125, .02, '#0c0c0e', { n: 14, rx: Math.PI / 2, mat: 'dark' }); b.box(0, .36 - k * .34, .2, .28, .02, .18, c, { flat: true }); } }); const L = [0, 1, 2].map(k => new THREE.Vector3(0, .18 - k * .34, .15).applyMatrix4(b.m)); this.heads.push({ L, node, group }); });
  }
  // the small signal for people on foot. group 0: along the street, 1: across it
  foot(b, x, y, z, ry, node, group = 0) { b.at(x, y, z, ry, () => { b.box(0, -.2, 0, .4, .42, .16, '#1c1d20', { mat: 'paint', flat: true }); b.box(0, .2, .12, .42, .02, .16, '#1c1d20', { mat: 'paint', flat: true }); this.feet.push({ m: b.m.clone().multiply(new THREE.Matrix4().makeTranslation(0, .01, .085)), node, group }); }); }
  // steady figure: go. Blinking hand: finish crossing. Steady hand: wait
  footState(t, q) { const c = (t + q.node * 4.3 + (q.group ? 10 : 0)) % 20; return c < 3.4 ? 0 : c < 9 ? (c * 2 % 1 < .5 ? 1 : 2) : 1; }
  icons() {
    const c = document.createElement('canvas'), n = 64; c.width = n * 2; c.height = n; const g = c.getContext('2d'), L = (w, ...p) => { g.lineWidth = w; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = g.fillStyle = this.walk[0]; g.beginPath(); g.arc(35, 11, 6, 0, 7); g.fill(); L(10, [33, 24], [31, 38]); L(6, [31, 38], [39, 47], [40, 58]); L(6, [30, 38], [26, 49], [17, 57]); L(5, [33, 23], [43, 31], [48, 36]); L(5, [31, 23], [22, 30], [20, 38]);
    g.strokeStyle = g.fillStyle = this.walk[1]; L(16, [97, 42], [97, 46]); for (const [x, y, l] of [[86, 34, 16], [93, 34, 22], [100, 34, 23], [107, 35, 19]]) L(6, [x, y], [x, y - l]); L(6, [104, 48], [115, 36]); L(20, [96, 40], [98, 46]); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  }
  build() {
    if (this.feet.length) { const n = this.feet.length, m = new THREE.MeshBasicMaterial({ map: this.icons(), transparent: true, depthWrite: false, toneMapped: false }), g = new THREE.PlaneGeometry(.31, .31); this.cell = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); g.setAttribute('cell', this.cell); m.onBeforeCompile = s => { s.vertexShader = 'attribute float cell;\n' + s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv.x=(uv.x+mod(cell,2.))*.5;').replace('#include <begin_vertex>', 'vec3 transformed=position*step(cell,1.5);'); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb*=2.2;'); }; this.lamps = new THREE.InstancedMesh(g, m, n); this.feet.forEach((q, i) => this.lamps.setMatrixAt(i, q.m)); this.lamps.frustumCulled = false; this.lamps.layers.enable(1); }
    const n = this.heads.length, g = new THREE.SphereGeometry(.105, 12, 8), m = this.mesh = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: '#fff' }), n); m.frustumCulled = false; m.layers.enable(1); m.layers.enable(2); for (let i = 0; i < n; i++) m.setColorAt(i, new THREE.Color()); const G = this.group = new THREE.Group(); this.glow = halos(this.heads.map(h => [h.L[0].x, h.L[0].y, h.L[0].z, 2.2, '#fff'])); G.add(m, this.glow); if (this.lamps) G.add(this.lamps); this.last = -1; return G;
  }
  // green 0-9, amber 9-11, red 11-20 for the main street
  state(t, node, group = 0) { const c = (t + node * 4.3 + (group ? 10 : 0)) % 20; return c < 9 ? 2 : c < 11 ? 1 : 0; }
  update(t) { const k = Math.floor(t * 4); if (k === this.last) return; this.last = k; if (this.lamps) { this.feet.forEach((q, i) => this.cell.setX(i, this.footState(t, q))); this.cell.needsUpdate = true; } const M = new THREE.Matrix4(), C = [['#ff2a14', 5], ['#ffa018', 4.4], ['#2aff9a', 3.6]].map(([c, q]) => new THREE.Color(c).multiplyScalar(q)), P = this.glow.geometry.attributes.position, A = this.glow.geometry.attributes.color; this.heads.forEach((h, i) => { const s = this.state(t, h.node, h.group), v = h.L[s]; this.mesh.setMatrixAt(i, M.makeTranslation(v.x, v.y, v.z)); this.mesh.setColorAt(i, C[s]); P.setXYZ(i, v.x, v.y, v.z); A.setXYZ(i, C[s].r / 4, C[s].g / 4, C[s].b / 4); }); this.mesh.instanceMatrix.needsUpdate = this.mesh.instanceColor.needsUpdate = P.needsUpdate = A.needsUpdate = true; }
  // the red light a car at s, travelling dir, should wait for: distance to its line, or Infinity
  wait(t, s, dir) { let w = Infinity; for (const q of this.stops) if (q.dir === dir) { const g = (q.s - s) * dir; if (g > -.5 && g < w && this.state(t, q.node) < 2) w = g; } return w; }
}

// An overhead signal on a mast arm, with the street's name. d: which kerb the pole stands on; dir: the traffic it speaks to
export function mast(b, P, sg, { s, d, reach, dir = 1, node, name, c = '#d8a81c', pole = '#4b4e54', green = '#1d6b46' }) {
  const q = d > 0 ? 1 : -1, f = dir > 0 ? Math.PI : 0; P.along(b, s, d, .1, () => {
    b.as('metal', () => { b.cyl(0, 0, 0, .13, 6.6, pole, { rt: .7, n: 12 }); b.cyl(0, 0, 0, .24, .55, pole, { n: 10 }); b.bar([0, 6, 0], [q * reach, 6.7, 0], .065, pole, { n: 8 }); b.bar([0, 5.2, 0], [q * 1.6, 6.2, 0], .035, pole); });
    for (const k of [.55, .98]) sg.head(b, q * reach * k, 6.05 + .55 * k, 0, f, node, 0, c); sg.head(b, 0, 3.2, dir > 0 ? -.24 : .24, f, node, 0, c); sg.head(b, q * .25, 3.2, 0, q * -Math.PI / 2, node, 1, c); sg.foot(b, 0, 2.3, dir > 0 ? -.2 : .2, f, node); sg.foot(b, q * .2, 2.3, 0, q * -Math.PI / 2, node, 1);
    if (name) { b.box(q * 1.5, 6.32, 0, 1.9, .42, .05, green, { mat: 'paint', flat: true }); for (const a of [0, Math.PI]) b.sign(name, q * 1.5, 6.34, a ? -.04 : .04, 1.8, .38, { bg: green, ry: a, lit: .9 }); } b.solid(0, 0, .35, .35, 6); });
}
// Crossings around a junction. Returns what the paint shader, the curbs and the drivers need to know about it.
export function junctions(list, sec, { half = 1.7, ways = [1], stopD, both = true, back = 2.6 }) {
  const o = { crossings: [], mouths: [], stops: [], ramps: [], lines: [] }; list.forEach((j, node) => { const c = sec(j.s), a = j.s - j.w - back - half, z = j.s + j.w + back + half; for (const s of both ? [a, z] : [a]) { const k = sec(s); o.crossings.push([s, half, k.l + .5, k.r - .5]); o.ramps.push(s); } for (const q of j.q || [1]) o.mouths.push(q > 0 ? [j.s - j.w, j.s + j.w, c.r + .9, c.r + 3.6] : [j.s - j.w, j.s + j.w, c.l - 3.6, c.l - .9]);
    for (const dir of ways) { const s = dir > 0 ? a - half - 1.3 : (both ? z : a) + half + 1.3, [d0, d1] = stopD(dir, sec(s)); o.stops.push([s, d0, d1]); o.lines.push({ s: s - dir * .4, dir, node }); } }); return o;
}
// Old positions along a street, spread out to make room for side streets. gaps: [[at, width]]
export function layout(P, gaps, shift = () => 0) {
  const M = s => { let k = s; for (const [a, w] of gaps) if (s > a) k += w; return k; }, I = s => { let k = s; for (const [a, w] of gaps) if (k > a) k = Math.max(a, k - w); return k; }, D = (s, d) => d + shift(M(s), d);
  return { M, I, D, pos: (s, d = 0) => P.pos(M(s), D(s, d)), face: (s, q) => P.face(M(s), q), heading: s => P.heading(M(s)), put: (b, s, d, fn, e = 0) => P.put(b, M(s), D(s, d), fn, e), along: (b, s, d, y, fn) => P.along(b, M(s), D(s, d), y, fn), ribbon: (b, a, z, d0, d1, ...r) => P.ribbon(b, M(a), M(z), D(a, d0), D(a, d1), ...r) };
}
