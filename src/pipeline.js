// The image pipeline:
// HDR scene → ambient occlusion + contact shadows → screen-space reflections → light shafts → bloom → lens, film curve and sharpening.
import * as THREE from './three.js';
import { U } from './materials.js';

const PHONE = matchMedia('(pointer:coarse)').matches; // its pixels are too small for a jagged edge to show
const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,1.,1.);}';

// Distance from the camera, once, at half size and in metres. The two passes that wander through the depth buffer read this small, simple picture
// instead of the full one, which is what makes them cheap
const NEARZ = 'varying vec2 vUv;uniform sampler2D tDepth;uniform vec2 nf;void main(){float z=texelFetch(tDepth,ivec2(gl_FragCoord.xy)*2,0).r;gl_FragColor=vec4(z>.99999?1e5:nf.x*nf.y/(nf.y-z*(nf.y-nf.x)),0.,0.,1.);}';

// Rebuilds view-space position and a flat normal from it. lens: 1/x scale, 1/y scale and the shift of the picture
const DEPTH = `
varying vec2 vUv;uniform sampler2D tDepth;uniform vec4 lens;uniform vec2 res;
float farAt(vec2 u){return texelFetch(tDepth,ivec2(clamp(u,vec2(0.),vec2(.9999))*res),0).r;}
vec3 viewPos(vec2 u){u=(floor(clamp(u,vec2(0.),vec2(.9999))*res)+.5)/res;float z=texelFetch(tDepth,ivec2(u*res),0).r;return vec3((u*2.-1.+lens.zw)*lens.xy*z,-z);}
vec2 screen(vec3 p){return ((p.xy/lens.xy)/-p.z-lens.zw)*.5+.5;}
vec3 viewNormal(vec3 p){vec2 e=1./res;vec3 a=viewPos(vUv+vec2(e.x,0.))-p,b=p-viewPos(vUv-vec2(e.x,0.)),c=viewPos(vUv+vec2(0.,e.y))-p,f=p-viewPos(vUv-vec2(0.,e.y));
  return normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(f.z)?c:f));}
float dither(){return fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));}
`;

// R: ambient occlusion. G: contact shadow, a short march toward the light that grounds paws, chairs and wheels.
const AO = `${DEPTH}uniform vec3 light;
void main(){vec3 p=viewPos(vUv);if(p.z<-120.){gl_FragColor=vec4(1.);return;}vec3 n=viewNormal(p);ivec2 ip=ivec2(gl_FragCoord.xy)&3;int bx=ip.x^ip.y,bi=((bx&1)<<3)|((ip.y&1)<<2)|(bx&2)|((ip.y&2)>>1);float dz=(float(bi)+.5)/16.; // 16 rotations that the 4x4 blur averages out exactly
  float R=min(1.15,.25-p.z*.24),rs=min(R/lens.y*.5/-p.z,.22),rn=dz*6.2832,o=0.,as=res.y/res.x;
  for(int i=0;i<N1;i++){float k=(float(i)+.5)/float(N1),an=k*21.+rn;vec3 v=viewPos(vUv+vec2(cos(an)*as,sin(an))*rs*k)-p;float vv=dot(v,v),vn=dot(v,n)+p.z*.00144-.02;float w=max(R*R-vv,0.);o+=w*w*w*max(vn/(vv+.02),0.);}
  o=max(0.,1.-o*2./(R*R*R*R*R*R*float(N1))*1.6);
  float far=smoothstep(50.,120.,-p.z),c=1.;
  if(-p.z<34.&&dot(n,light)>.02){float len=.42;vec3 s=p+n*(.015-p.z*.0012);for(int i=0;i<N2;i++){vec3 q=s+light*len*(float(i)+dz)/float(N2);float d=-farAt(screen(q))-q.z;if(d>.012-p.z*.0008&&d<.3){c=float(i)/float(N2)*.7;break;}}c=mix(c,1.,smoothstep(20.,34.,-p.z));}
  gl_FragColor=vec4(mix(o,1.,far),c,1.,1.);}`;

// Reflective surfaces store their mirror strength in the alpha channel (1 - alpha). Each of those pixels marches
// through the depth buffer. Rays that miss add nothing, and the sky reflection already in the material stays.
const SSR = `${DEPTH}uniform sampler2D tScene;
void main(){gl_FragColor=vec4(0.);float m=clamp(1.-texture2D(tScene,vUv).a,0.,1.);if(m<.03)return;vec3 p=viewPos(vUv);if(p.z<-140.)return;
  vec3 n=viewNormal(p),v=normalize(p),r=reflect(v,n);if(r.z>.55)return;float st=.12-p.z*.012,t=st*(.6+dither()),pt=0.;bool hit=false;vec2 u;
  for(int i=0;i<N1;i++){vec3 q=p+n*.03+r*t;if(q.z>-.1)return;u=screen(q);if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)return;float d=-farAt(u)-q.z;if(d>0.&&d<st*3.+.4){hit=true;break;}pt=t;t+=st;st*=GROW;}
  if(!hit)return;for(int i=0;i<5;i++){float mt=(pt+t)*.5;vec3 q=p+n*.03+r*mt;vec2 w=screen(q);if(-farAt(w)-q.z>0.){t=mt;u=w;}else pt=mt;}
  vec2 e=smoothstep(vec2(0.),vec2(.14),u)*(1.-smoothstep(vec2(.86),vec2(1.),u));gl_FragColor=vec4(min(texture2D(tScene,u).rgb,vec3(5.)),m*e.x*e.y*(1.-smoothstep(.15,.55,r.z)));}`;

// Both are smoothed at their own small size, so the last pass only has to read them once
const AO_SOFT = `varying vec2 vUv;uniform sampler2D tFrom;uniform vec2 px;void main(){gl_FragColor=(texture2D(tFrom,vUv+px*vec2(-1.5,-1.5))+texture2D(tFrom,vUv+px*vec2(.5,-1.5))+texture2D(tFrom,vUv+px*vec2(-1.5,.5))+texture2D(tFrom,vUv+px*vec2(.5,.5)))*.25;}`; // a 4x4 box in four reads
const SSR_SOFT = `varying vec2 vUv;uniform sampler2D tFrom;uniform vec2 px;void main(){vec4 s=vec4(0.);for(int i=0;i<3;i++)for(int j=0;j<3;j++){vec4 q=texture2D(tFrom,vUv+(vec2(i,j)-1.)*px*1.2);s+=vec4(q.rgb*q.a,q.a);}gl_FragColor=s/9.;}`;

// Bright sky near the sun, smeared away from it wherever nothing blocks the way
const SHAFT_MASK = `varying vec2 vUv;uniform sampler2D tScene,tDepth;uniform vec2 sun;uniform float aspect;
void main(){float sky=step(9e4,texture2D(tDepth,vUv).r);vec2 d=(vUv-sun)*vec2(aspect,1.);vec3 c=min(texture2D(tScene,vUv).rgb,vec3(4.));gl_FragColor=vec4(c*sky*exp(-dot(d,d)*7.),1.);}`;
const SHAFT_BLUR = `varying vec2 vUv;uniform sampler2D tMask;uniform vec2 sun;uniform float len;
void main(){vec2 s=(sun-vUv)*len/12.;vec3 c=vec3(0.);float w=1.,t=0.;vec2 u=vUv;for(int i=0;i<12;i++){c+=texture2D(tMask,clamp(u,0.,1.)).rgb*w;t+=w;w*=.93;u+=s;}gl_FragColor=vec4(c/t,1.);}`;

// Bloom: a chain of soft half-size copies, added back together on the way up. Wide, smooth and cheap.
const DOWN = `varying vec2 vUv;uniform sampler2D tFrom;uniform vec2 px;uniform float first;
vec3 tap(vec2 o){vec3 c=min(texture2D(tFrom,vUv+o*px).rgb,vec3(24.));if(first>.5){float l=max(c.r,max(c.g,c.b));float k=max(0.,l-1.05);k=k*k/(k+.6);c*=k/max(l,1e-4);c/=1.+max(c.r,max(c.g,c.b))*.12;}return c;}
void main(){vec3 c=tap(vec2(0.))*.25;c+=(tap(vec2(-1.,-1.))+tap(vec2(1.,-1.))+tap(vec2(-1.,1.))+tap(vec2(1.,1.)))*.1875;gl_FragColor=vec4(c,1.);}`;
const UP = `varying vec2 vUv;uniform sampler2D tFrom;uniform vec2 px;uniform float k;
void main(){vec3 c=texture2D(tFrom,vUv).rgb*4.;for(int i=0;i<4;i++){float a=float(i)*1.5708;vec2 d=vec2(cos(a),sin(a));c+=texture2D(tFrom,vUv+d*px*1.4).rgb*2.;c+=texture2D(tFrom,vUv+vec2(d.x-d.y,d.x+d.y)*px).rgb;}gl_FragColor=vec4(c/16.*k,1.);}`;

const FINAL = `varying vec2 vUv;uniform sampler2D tScene,tAo,tSsr,tShaft,tBloom,tDepth,tOld;uniform float old,push;uniform vec4 veil;uniform vec2 px,res;uniform float up,mirror,exposure,bloom,sat,shaft,dof,focus,near,far,time;uniform vec3 warm;
vec3 aces(vec3 c){c*=exposure/.6;c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c;vec3 a=c*(c+.0245786)-.000090537,b=c*(.983729*c+.4329510)+.238081;c=a/b;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.);}
float dist(vec2 u){float z=texture2D(tDepth,u).r;return near*far/(far-z*(far-near));}
float blurAt(vec2 u){float d=dist(u);return clamp(abs(d-focus)/max(d,.1)*1.5-(d>focus?.66:.28),0.,1.);}
// The scene may be drawn a little smaller than the screen. This cubic filter enlarges it with crisp edges, where plain stretching would blur
vec3 enlarge(vec2 uv){vec2 s=uv*res,c=floor(s-.5)+.5,f=s-c,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2,a=(c-1.)/res,b=(c+w2/w)/res,d=(c+2.)/res;
  #define S(x,y) min(texture2D(tScene,vec2(x,y)).rgb,vec3(6.))
  if(up<.5){a=uv-1./res;b=uv;d=uv+1./res;}
  vec3 m=S(b.x,b.y),l=S(a.x,b.y),r=S(d.x,b.y),n=S(b.x,a.y),o=S(b.x,d.y),k=m;if(up>.5){k=m*w.x*w.y+l*w0.x*w.y+r*w3.x*w.y+n*w.x*w0.y+o*w.x*w3.y;k/=w.x*w.y+(w0.x+w3.x)*w.y+w.x*(w0.y+w3.y);}
  k=clamp(k+(m*4.-l-r-n-o)*mix(.16,.07,up),min(m,min(min(l,r),min(n,o))),max(m,max(max(l,r),max(n,o)))); // crisp, never beyond the neighbours
${PHONE ? '' : `
  vec4 q=vec4(l.g,r.g,n.g,o.g);q/=1.+q;float e=m.g/(1.+m.g),hi=max(e,max(max(q.x,q.y),max(q.z,q.w))),lo=min(e,min(min(q.x,q.y),min(q.z,q.w))),j=smoothstep(.1,.3,(hi-lo)/(hi+.04)); // steps along a hard edge are smoothed in the edge's own direction
  if(j>0.){vec2 g=vec2(q.z-q.w,q.y-q.x);float L=length(g);if(L>.02){g*=.9/(L*res);vec3 A=S(uv.x+g.x,uv.y+g.y),B=S(uv.x-g.x,uv.y-g.y);k=mix(k,(k/(1.+k.g)+A/(1.+A.g)+B/(1.+B.g))/(1./(1.+k.g)+1./(1.+A.g)+1./(1.+B.g)),j*.8);}}`}
  return k;}
void main(){vec3 c=dof<.01?enlarge(vUv):texture2D(tScene,vUv).rgb;
  if(dof>.01){float cc=blurAt(vUv),w=1.;float R=dof*res.y*.0085;for(int i=0;i<22;i++){float f=float(i)+.5,r=sqrt(f/22.)*R,a=f*2.39996;vec2 u=vUv+vec2(cos(a),sin(a))*r/res;float k=blurAt(u);k=max(k*step(r/R,k+.15),cc*step(r/R,cc+.05)*step(dist(vUv)-.5,dist(u)));c+=min(texture2D(tScene,u).rgb,vec3(8.))*k;w+=k;}c/=w;}
  if(mirror>.5){vec4 s=texture2D(tSsr,vUv);c=c*(1.-s.a*.8)+s.rgb;}
  {vec2 a=texture2D(tAo,vUv+px*.5).rg;c*=mix(1.,a.r,.8)*mix(1.,a.g,.5);}
  if(shaft>.001)c+=texture2D(tShaft,vUv).rgb*shaft;
  c+=texture2D(tBloom,vUv).rgb*bloom;vec2 q=vUv-.5;c*=1.-dot(q,q)*.42;c=aces(c*warm);c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,sat);c=mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));c+=(fract(sin(dot(gl_FragCoord.xy+time,vec2(12.9,78.2)))*43758.5)-.5)/170.;
  c=mix(c,veil.rgb,veil.a);if(old>.001)c=mix(c,texture2D(tOld,(vUv-.5)*(1.-push)+.5).rgb,old);gl_FragColor=vec4(c,1.);}`; // the haze and the last picture of the scene before, see passage.js

const quad = (fragmentShader, uniforms) => { const q = new THREE.FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: VS, fragmentShader, uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, v]) => [k, v?.value !== undefined ? v : { value: v }])) })); q.u = q.material.uniforms; return q; };
const target = (type = THREE.HalfFloatType, format = THREE.RGBAFormat) => new THREE.WebGLRenderTarget(4, 4, { type, format, depthBuffer: false });
const light = () => target(THREE.UnsignedInt101111Type, THREE.RGBFormat); // light without transparency takes half the memory traffic
const V2 = () => new THREE.Vector2();
const dir = new THREE.Vector3(), look = new THREE.Vector3();

export class Pipeline {
  constructor(renderer) {
    this.r = renderer; this.exposure = 1.05; this.dof = 0; this.focus = 8; this.shafts = .5;
    this.ao = target(THREE.UnsignedByteType); this.ao2 = target(THREE.UnsignedByteType); this.ssr = target(); this.ssr2 = target(); this.aoSoft = quad(AO_SOFT, { tFrom: this.ao.texture, px: V2() }); this.ssrSoft = quad(SSR_SOFT, { tFrom: this.ssr.texture, px: V2() }); this.s1 = light(); this.s2 = light(); this.z = target(THREE.FloatType, THREE.RedFormat); this.z.texture.minFilter = this.z.texture.magFilter = THREE.NearestFilter;
    this.mips = Array.from({ length: 6 }, light); renderer.getContext().getExtension('EXT_color_buffer_float'); this.bloom = .12; this.sat = 1.06;
    this.downQ = quad(DOWN, { tFrom: null, px: V2(), first: 0 }); this.upQ = quad(UP, { tFrom: null, px: V2(), k: 1 }); Object.assign(this.upQ.material, { transparent: true, blending: THREE.AdditiveBlending });
    const depth = () => ({ tDepth: this.z.texture, lens: new THREE.Vector4(), res: V2() }); this.zQ = quad(NEARZ, { tDepth: null, nf: V2() });
    this.aoQ = quad(AO, { ...depth(), light: new THREE.Vector3() });
    this.ssrQ = quad(SSR, { ...depth(), tScene: null });
    this.maskQ = quad(SHAFT_MASK, { tScene: null, tDepth: this.z.texture, sun: V2(), aspect: 1 });
    this.blurQ = quad(SHAFT_BLUR, { tMask: null, sun: V2(), len: .5 });
    this.out = quad(FINAL, { tScene: null, tAo: this.ao2.texture, tSsr: this.ssr2.texture, up: 0, mirror: 1, tShaft: this.s1.texture, tBloom: this.mips[0].texture, tDepth: null, px: V2(), res: V2(), exposure: 1, bloom: .1, sat: 1, shaft: 0, dof: 0, focus: 8, near: .1, far: 100, time: U.t, warm: new THREE.Color('#fff'), tOld: null, old: 0, push: 0, veil: new THREE.Vector4(0, 0, 0, 0) });
  }
  get warm() { return this.out.u.warm.value; }
  // q: msaa, taps of the ambient occlusion and the contact shadow, steps of the reflections (0 for none), mips of the bloom
  configure(q) {
    const set = (m, d) => { if (JSON.stringify(m.defines) !== JSON.stringify(d)) { m.defines = d; m.needsUpdate = true; } }; set(this.aoQ.material, { N1: q.taps[0], N2: q.taps[1] }); this.steps = q.steps; if (q.steps) set(this.ssrQ.material, { N1: q.steps, GROW: q.steps > 30 ? '1.13' : '1.24' }); this.used = q.mips;
    U.mirror.value = 1; if (this.rt?.samples === q.msaa) return; this.rt?.depthTexture?.dispose(); this.rt?.dispose(); this.w = 0; this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: q.msaa }); this.rt.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    for (const o of [this.zQ, this.out]) o.u.tDepth.value = this.rt.depthTexture; for (const o of [this.ssrQ, this.maskQ, this.out]) o.u.tScene.value = this.rt.texture;
  }
  // w, h: the scene. W, H: the canvas
  size(w, h, W = w, H = h) {
    this.out.u.up.value = W > w * 1.02 ? 1 : 0; if (w === this.w && h === this.h) return; this.w = w; this.h = h; const hw = w >> 1, hh = h >> 1;
    this.rt.setSize(w, h); for (const s of [this.z, this.ao, this.ao2, this.ssr, this.ssr2]) s.setSize(hw, hh); for (const s of [this.s1, this.s2]) s.setSize(w >> 2, h >> 2); this.mips.forEach((m, i) => m.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))));
    for (const o of [this.aoQ, this.ssrQ]) o.u.res.value.set(hw, hh); for (const o of [this.aoSoft, this.ssrSoft]) o.u.px.value.set(1 / hw, 1 / hh); this.out.u.px.value.set(1 / hw, 1 / hh); this.out.u.res.value.set(w, h);
  }
  // The picture on screen now is kept, to be mixed into the next ones
  hold() {
    const s = this.r.getDrawingBufferSize(new THREE.Vector2()), k = this.touch ? .6 : 1, t = new THREE.WebGLRenderTarget(Math.round(s.x * k), Math.round(s.y * k), { depthBuffer: false }), was = this.kept, o = this.out.u;
    this.pass(this.out, t); this.r.setRenderTarget(null); was?.dispose(); this.kept = t; o.tOld.value = t.texture; o.old.value = 1; o.push.value = 0;
  }
  letGo() { this.kept?.dispose(); this.kept = null; this.out.u.tOld.value = null; this.out.u.old.value = 0; }
  pass(q, to) { this.r.setRenderTarget(to); q.render(this.r); }
  // sun: world direction of the sun or moon. light: world direction of the key light.
  render(scene, camera, sun, light) {
    const r = this.r, o = this.out.u; r.setRenderTarget(this.rt); r.render(scene, camera);
    const e = camera.projectionMatrix.elements; for (const p of [this.aoQ, this.ssrQ]) p.u.lens.value.set(1 / e[0], 1 / e[5], e[8], e[9]); this.zQ.u.nf.value.set(camera.near, camera.far); this.pass(this.zQ, this.z);
    this.aoQ.u.light.value.copy(light).transformDirection(camera.matrixWorldInverse); this.pass(this.aoQ, this.ao); this.pass(this.aoSoft, this.ao2); const mirror = this.steps && U.mirror.value; o.mirror.value = mirror ? 1 : 0; if (mirror) { this.pass(this.ssrQ, this.ssr); this.pass(this.ssrSoft, this.ssr2); }
    o.shaft.value = this.shaftPass(camera, sun); this.glow();
    o.bloom.value = this.bloom; o.sat.value = this.sat; o.dof.value = this.dof; o.focus.value = this.focus; o.near.value = camera.near; o.far.value = camera.far; o.exposure.value = this.exposure; this.pass(this.out, null);
  }
  glow() {
    const M = this.mips.slice(0, this.used), D = this.downQ.u, P = this.upQ.u; let from = this.rt;
    M.forEach((m, i) => { D.tFrom.value = from.texture; D.px.value.set(1 / from.width, 1 / from.height); D.first.value = i ? 0 : 1; this.pass(this.downQ, m); from = m; });
    const keep = this.r.autoClear; this.r.autoClear = false; for (let i = M.length - 1; i > 0; i--) { P.tFrom.value = M[i].texture; P.px.value.set(1 / M[i].width, 1 / M[i].height); P.k.value = .9; this.pass(this.upQ, M[i - 1]); } this.r.autoClear = keep;
  }
  shaftPass(camera, sun) {
    camera.getWorldDirection(look); const facing = look.dot(sun), k = this.shafts * THREE.MathUtils.smoothstep(facing, .35, .8); if (k < .01) return 0;
    dir.copy(sun).multiplyScalar(100).add(camera.position).project(camera); const x = dir.x * .5 + .5, y = dir.y * .5 + .5;
    this.maskQ.u.sun.value.set(x, y); this.maskQ.u.aspect.value = camera.aspect; this.pass(this.maskQ, this.s1);
    for (const [from, to, len] of [[this.s1, this.s2, .28], [this.s2, this.s1, .75]]) { this.blurQ.u.tMask.value = from.texture; this.blurQ.u.sun.value.set(x, y); this.blurQ.u.len.value = len; this.pass(this.blurQ, to); }
    return k;
  }
}
