// Surfaces, windows, foliage and the final image. One material draws every solid surface; a per-vertex layer number picks its texture.
import * as THREE from './three.js';

export const LAYER = { plaster: 0, concrete: 1, brick: 2, stone: 3, asphalt: 4, paver: 5, snow: 6, wood: 7, metal: 8, smooth: 9, cloth: 10, cobble: 11, paint: 12, glass: 13, skin: 14, chrome: 15, wet: 16, dark: 17, // 20+: whole facades drawn in the shader; +10 = far-away scale
  punched: 20, curtain: 21, ribbon: 22, piers: 23, farPunched: 30, farCurtain: 31, farRibbon: 32, farPiers: 33 };
//            texture, tiles per unit, roughness, metalness   then normal strength
const T = { plaster: [0, .22, .82, 0, .5], concrete: [1, .2, .78, 0, .7], brick: [2, .42, .82, 0, 1.1], stone: [3, .3, .74, 0, .9], asphalt: [4, .3, .8, 0, .9], paver: [5, .3, .68, 0, .8], snow: [6, .28, .62, 0, .8], wood: [7, .5, .58, 0, .7], metal: [8, .5, .42, .75, .4], smooth: [9, .3, .5, 0, 0], cloth: [10, 1.4, .92, 0, .7], cobble: [11, .24, .85, 0, 1],
  paint: [9, .3, .2, .1, 0], glass: [9, .3, .05, .35, 0], skin: [9, .3, .55, 0, 0], chrome: [9, .3, .16, 1, 0], wet: [4, .3, .16, 0, .45], dark: [9, .3, .75, 0, 0] };
export const U = { night: { value: .5 }, t: { value: 0 }, wetness: { value: 0 } };
export const tex = {};
async function image(u) { const i = new Image(); i.src = u; await i.decode(); return i; }
export async function loadTextures(renderer) {
  const arr = async (u) => { const i = await image(u), n = i.height / 512, c = document.createElement('canvas'); c.width = 512; c.height = i.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0); const t = new THREE.DataArrayTexture(new Uint8Array(g.getImageData(0, 0, 512, i.height).data.buffer), 512, 512, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); t.needsUpdate = true; return t; };
  const flat = async u => { const t = new THREE.Texture(await image(u)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; return t; };
  [tex.detail, tex.normal, tex.foliage, tex.cloud] = await Promise.all([arr('textures/detail.webp'), arr('textures/normal.webp'), flat('textures/foliage.webp'), flat('textures/cloud.webp')]);
}
const HASH = 'float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}\n';

let uber; export function surface() {
  if (uber) return uber; const P = [], Q = []; for (const k in LAYER) if (LAYER[k] < 20) { const v = T[k]; P[LAYER[k]] = new THREE.Vector4(...v.slice(0, 4)); Q[LAYER[k]] = v[4]; }
  uber = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide, envMapIntensity: 1 });
  uber.onBeforeCompile = s => {
    Object.assign(s.uniforms, { tD: { value: tex.detail }, tN: { value: tex.normal }, uP: { value: P }, uQ: { value: Q }, uNight: U.night, uWet: U.wetness });
    s.vertexShader = 'attribute vec2 auv;attribute float mat;varying vec2 vA;flat varying float vMat;varying vec3 vW;varying float vUp;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvA=auv;vMat=mat;vW=(modelMatrix*vec4(position,1.)).xyz;vUp=normal.y;');
    s.fragmentShader = `precision highp sampler2DArray;uniform sampler2DArray tD,tN;uniform vec4 uP[18];uniform float uQ[18];uniform float uNight,uWet;varying vec2 vA;flat varying float vMat;varying vec3 vW;varying float vUp;\n${HASH}
      float gRough,gMetal,gNS;vec3 gEm;vec2 gUV;float gL;\n` + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
      gEm=vec3(0.);gNS=0.;gMetal=0.;gL=0.;gUV=vA;
      if(vMat<19.5){int k=int(vMat+.5);vec4 P=uP[k];gUV=vA*P.y;gL=P.x;vec4 d=texture(tD,vec3(gUV,gL));float mac=texture(tD,vec3(gUV*.19+.37,1.)).r;
        float tone=d.r*2.;if(k<12||k==16)tone*=mix(1.,mac*2.,.55);
        if(k<6&&abs(vUp)<.5){tone*=mix(.68,1.,smoothstep(-.1,1.5,vW.y));}
        diffuseColor.rgb*=tone;gRough=P.z+(d.g-.55)*.5;gMetal=P.w;gNS=uQ[k];
        if((k==4||k==5||k==16)&&vUp>.5){float pud=smoothstep(.5,.62,texture(tD,vec3(vA*.045,0.)).r+.35*(texture(tD,vec3(vA*.013+.2,1.)).r-.5))*uWet;gRough=mix(gRough,.06,pud);gNS*=1.-pud*.9;diffuseColor.rgb*=1.-.45*max(pud,uWet*.5);}
      }else if(abs(vUp)>.6){gRough=.9;diffuseColor.rgb*=.8*texture(tD,vec3(vA*.2,1.)).r*2.;}
      else{ // a facade, floor by floor
        float st=vMat-20.,far=step(9.9,st);st-=far*10.;float sd=fract(st),id=floor(st);float S=far>.5?.42:1.;vec2 m=vA/S;vec3 wall=diffuseColor.rgb;
        vec2 cs=id<.5?vec2(2.3,2.75):id<1.5?vec2(1.5,2.9):id<2.5?vec2(4.6,2.8):vec2(1.9,2.75);vec2 c=floor(m/cs),f=fract(m/cs);vec2 w=fwidth(m/cs);float blur=clamp(max(w.x,w.y)*1.6-.35,0.,1.);
        vec2 lo=id<.5?vec2(.24,.2):id<1.5?vec2(.035,.2):id<2.5?vec2(.0,.3):vec2(.27,.14),hi=id<.5?vec2(.76,.78):id<1.5?vec2(.965,.985):id<2.5?vec2(1.,.86):vec2(.73,.9);
        vec2 e=max(w,vec2(.001));vec2 a=smoothstep(lo-e,lo+e,f)*(1.-smoothstep(hi-e,hi+e,f));float win=a.x*a.y;float cov=(hi.x-lo.x)*(hi.y-lo.y);win=mix(win,cov,blur);
        float r=h2(c+sd*917.),r2=h2(c.yx+sd*311.),fl=h2(vec2(c.y,sd*77.));float p=uNight*(id==1.?.75:.62)*(.55+.9*fl);float lit=step(r,p);lit=mix(lit,p*.8,blur);
        vec3 lc=mix(vec3(1.,.62,.28),r2>.72?vec3(.62,.82,1.):vec3(1.,.84,.6),r2);float room=.45+.55*smoothstep(0.,1.,f.y)*(.6+.4*h2(floor(f*vec2(3.,2.))+c));
        gEm=lc*lit*win*mix(room,.7,blur)*(far>.5?.62:.9);vec3 gl=mix(vec3(.035,.05,.075),vec3(.09,.12,.17),r2);
        float tn=texture(tD,vec3(vA*.24,id<.5&&sd>.5?2.:0.)).r*2.;if(id==3.){float sp=smoothstep(.2,.26,f.x)*(1.-smoothstep(.74,.8,f.x));wall*=mix(1.,.62,sp*(1.-blur));}
        if(id==1.)wall*=.6;diffuseColor.rgb=mix(wall*tn,gl,win);gRough=mix(.78,.07+.1*blur,win);gMetal=mix(0.,.55,win);
        if(far<.5){gUV=vA*.42;gL=2.;gNS=(id<.5&&sd>.5)?(1.-win)*.8:0.;}
      }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(gRough,.04,1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gMetal;')
      .replace('#include <normal_fragment_maps>', `if(gNS>.01){vec3 dp1=dFdx(-vViewPosition),dp2=dFdy(-vViewPosition);vec2 du1=dFdx(gUV),du2=dFdy(gUV);vec3 q1=cross(dp2,normal),q0=cross(normal,dp1);vec3 Tn=q1*du1.x+q0*du2.x,B=q1*du1.y+q0*du2.y;float dt=max(dot(Tn,Tn),dot(B,B));if(dt>0.){float sc=faceDirection*inversesqrt(dt);vec3 n=texture(tN,vec3(gUV,gL)).xyz*2.-1.;normal=normalize(Tn*(n.x*sc*gNS)+B*(n.y*sc*gNS)+normal*n.z);}}`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=gEm;');
  }; return uber;
}

// Windows you can look into: each pane ray-casts a small furnished room.
let winM; export function windowMat() {
  if (winM) return winM; winM = new THREE.MeshStandardMaterial({ color: '#0b1018', roughness: .07, metalness: .3, side: THREE.DoubleSide });
  winM.onBeforeCompile = s => {
    s.vertexShader = 'attribute vec4 wuv;attribute vec3 wtan;attribute vec4 wcol;varying vec4 vWu;varying vec4 vWc;varying vec3 vVt;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWu=wuv;vWc=wcol;vec3 wp=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;vec3 wn=normalize(mat3(modelMatrix)*normal),wt=normalize(mat3(modelMatrix)*wtan);vVt=vec3(dot(wp,wt),dot(wp,cross(wn,wt)),-dot(wp,wn));');
    s.fragmentShader = `varying vec4 vWu;varying vec4 vWc;varying vec3 vVt;\n${HASH}` + s.fragmentShader.replace('#include <emissivemap_fragment>', `
      {vec2 sz=vWu.zw;vec2 p=(vWu.xy-.5)*sz;vec3 d=normalize(vVt+1e-4);d.z=max(d.z,.05);float seed=vWc.a;vec2 R=vec2(sz.x*.5+.55+.5*seed,sz.y*.5+.22);float D=1.6+2.2*fract(seed*7.3);
       float tx=((d.x>0.?R.x:-R.x)-p.x)/d.x,ty=((d.y>0.?R.y:-R.y)-p.y)/d.y,tz=D/d.z;float t=min(tz,min(tx,ty));vec3 q=vec3(p,0.)+d*t;float dep=q.z/D;
       vec3 base=mix(vec3(.93,.86,.74),vec3(.72,.80,.82),step(.6,fract(seed*3.7)));vec3 c;if(t==tz){c=base;vec2 g=q.xy/R;float pic=step(abs(g.x-.3+.5*seed),.22)*step(abs(g.y-.2),.26);c=mix(c,mix(vec3(.5,.25,.2),vec3(.2,.35,.42),fract(seed*11.)),pic);float shelf=step(g.y,-.18-.25*fract(seed*5.));c=mix(c,vec3(.30,.20,.14)*(.7+.6*h2(floor(vec2(g.x*9.,g.y*7.))+seed*40.)),shelf);}
       else if(t==ty)c=d.y>0.?vec3(1.):vec3(.36,.24,.16);else c=base*.82;
       vec3 L=vec3((fract(seed*13.)-.5)*R.x,R.y*.72,D*.5);float at=1./(.35+dot(q-L,q-L)*.55);float bulb=smoothstep(.16,.10,length((vec3(p,0.)+d*dot(L-vec3(p,0.),d)-L)));
       float lit=step(.08,max(vWc.r,max(vWc.g,vWc.b)));vec3 e=c*vWc.rgb*at*1.5+vWc.rgb*bulb*3.;float cur=fract(seed*17.);float op=mix(.55,1.05,fract(seed*23.));float ed=abs(vWu.x-.5)*2.;float fold=.75+.25*sin(vWu.x*sz.x*34.);
       float cm=step(op,ed)*step(.35,cur);e=mix(e,vWc.rgb*fold*.42*mix(vec3(1.),vec3(1.,.75,.6),cur),cm);e*=lit;e+=(1.-lit)*vec3(.010,.013,.022)*(1.+c);totalEmissiveRadiance+=e;}`);
  }; return winM;
}
let leafM; export function leafMat() { if (leafM) return leafM; leafM = new THREE.MeshStandardMaterial({ map: tex.foliage, alphaTest: .42, side: THREE.DoubleSide, vertexColors: true, roughness: .75, envMapIntensity: .6 }); leafM.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*.10;'); }; return leafM; }

// ── image pipeline: HDR scene → ambient occlusion → bloom → film curve ──
const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,1.,1.);}';
export class Pipeline {
  constructor(r) {
    this.r = r; this.tier = 3; this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); this.rt.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.ao = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }); this.bloom = new THREE.UnrealBloomPass(new THREE.Vector2(256, 256), .34, .55, 1.0); this.exposure = 1.05;
    this.aoQ = new THREE.FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { d: { value: this.rt.depthTexture }, pi: { value: new THREE.Matrix4() }, pr: { value: new THREE.Matrix4() }, res: { value: new THREE.Vector2() } }, vertexShader: VS, fragmentShader: `varying vec2 vUv;uniform sampler2D d;uniform mat4 pi,pr;uniform vec2 res;vec3 P(vec2 u){vec4 c=pi*vec4(vec3(u,texture2D(d,u).r)*2.-1.,1.);return c.xyz/c.w;}
      void main(){vec3 p=P(vUv);if(p.z<-120.){gl_FragColor=vec4(1.);return;}vec2 e=1./res;vec3 a=P(vUv+vec2(e.x,0.))-p,b=p-P(vUv-vec2(e.x,0.)),c=P(vUv+vec2(0.,e.y))-p,f=p-P(vUv-vec2(0.,e.y));vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(f.z)?c:f));
      float R=1.15,rs=R*pr[1][1]*.5/-p.z;rs=min(rs,.22);float rn=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832,o=0.;float as=res.y/res.x;for(int i=0;i<11;i++){float k=(float(i)+.5)/11.,an=k*21.+rn;vec3 v=P(vUv+vec2(cos(an)*as,sin(an))*rs*k)-p;float vv=dot(v,v),vn=dot(v,n)-.012*-p.z*.12-.02;float w=max(R*R-vv,0.);o+=w*w*w*max(vn/(vv+.02),0.);}
      o=max(0.,1.-o*2.4/(R*R*R*R*R*R*11.)*1.6);gl_FragColor=vec4(mix(o,1.,smoothstep(50.,120.,-p.z)));}` }));
    this.out = new THREE.FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { s: { value: this.rt.texture }, ao: { value: this.ao.texture }, px: { value: new THREE.Vector2() }, ex: { value: 1 }, useAo: { value: 1 }, time: U.t, warm: { value: new THREE.Color('#fff') } }, vertexShader: VS, fragmentShader: `varying vec2 vUv;uniform sampler2D s,ao;uniform vec2 px;uniform float ex,useAo,time;uniform vec3 warm;
      vec3 aces(vec3 c){c*=ex/.6;c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c;vec3 a=c*(c+.0245786)-.000090537,b=c*(.983729*c+.4329510)+.238081;c=a/b;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.);}
      void main(){vec3 c=texture2D(s,vUv).rgb;if(useAo>.5){float a=0.;for(int i=0;i<4;i++)for(int j=0;j<4;j++)a+=texture2D(ao,vUv+(vec2(i,j)-1.5)*px).r;c*=mix(1.,a/16.,.85);}
      vec2 q=vUv-.5;c*=1.-dot(q,q)*.42;c=aces(c*warm);c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.06);c=mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));c+=(fract(sin(dot(gl_FragCoord.xy+time,vec2(12.9,78.2)))*43758.5)-.5)/170.;gl_FragColor=vec4(c,1.);}` }));
  }
  size(w, h) { this.w = w; this.h = h; this.rt.setSize(w, h); this.ao.setSize(w >> 1, h >> 1); this.bloom.setSize(w >> 1, h >> 1); }
  render(scene, camera) {
    const r = this.r; if (this.tier < 1) { r.setRenderTarget(null); r.render(scene, camera); return; }
    r.setRenderTarget(this.rt); r.render(scene, camera);
    const o = this.out.material.uniforms; o.useAo.value = this.tier > 2 ? 1 : 0; if (this.tier > 2) { const u = this.aoQ.material.uniforms; u.pi.value.copy(camera.projectionMatrixInverse); u.pr.value.copy(camera.projectionMatrix); u.res.value.set(this.w >> 1, this.h >> 1); r.setRenderTarget(this.ao); this.aoQ.render(r); o.px.value.set(2 / this.w, 2 / this.h); }
    if (this.tier > 1) this.bloom.render(r, null, this.rt, 0, false); o.ex.value = this.exposure; r.setRenderTarget(null); this.out.render(r);
  }
}
