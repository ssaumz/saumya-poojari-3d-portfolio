// Surfaces, windows and foliage. One material draws every solid surface; a per-vertex layer number picks its texture.
import * as THREE from './three.js';
import { unpack } from './prep.js';

export const LAYER = { plaster: 0, concrete: 1, brick: 2, stone: 3, asphalt: 4, paver: 5, snow: 6, wood: 7, metal: 8, smooth: 9, cloth: 10, cobble: 11, paint: 12, glass: 13, skin: 14, chrome: 15, wet: 16, dark: 17, // 20+: whole facades drawn in the shader; +10 = far-away scale
  punched: 20, curtain: 21, ribbon: 22, piers: 23, farPunched: 30, farCurtain: 31, farRibbon: 32, farPiers: 33 };
//            texture, tiles per unit, roughness, metalness   then normal strength
const T = { plaster: [0, .22, .82, 0, .5], concrete: [1, .2, .78, 0, .7], brick: [2, .42, .82, 0, 1.1], stone: [3, .3, .74, 0, .9], asphalt: [4, .3, .8, 0, .9], paver: [5, .3, .68, 0, .8], snow: [6, .28, .62, 0, .8], wood: [7, .5, .58, 0, .7], metal: [8, .5, .42, .75, .4], smooth: [9, .3, .5, 0, 0], cloth: [10, 1.4, .92, 0, .7], cobble: [11, .24, .85, 0, 1],
  paint: [9, .3, .2, .1, 0], glass: [9, .3, .05, .35, 0], skin: [9, .3, .55, 0, 0], chrome: [9, .3, .16, 1, 0], wet: [4, .3, .16, 0, .45], dark: [9, .3, .75, 0, 0] };
export const U = { night: { value: .5 }, t: { value: 0 }, wetness: { value: 0 }, sun: { value: new THREE.Vector3(0, 1, 0) }, sunC: { value: new THREE.Color('#000') }, mirror: { value: 0 }, relief: { value: 1 } };
export const tex = {};
// relief: whether joints and stones get real depth up close. Without it the height map is not even downloaded
export async function loadTextures(renderer, { small, relief }) { // phones get half-size files: a quarter of the download and memory
  const at = `textures/${small ? 'small/' : ''}`, stack = ({ data, w, h }) => { const t = new THREE.DataArrayTexture(data, w, w, h / w); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); t.needsUpdate = true; return t; };
  const flat = async u => { const i = new Image(); i.src = u; await i.decode(); const t = new THREE.Texture(i); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; return t; };
  U.relief.value = relief ? 1 : 0; const none = { data: new Uint8Array(16).fill(255), w: 1, h: 4 };
  [tex.detail, tex.normal, tex.height, tex.foliage, tex.cloud] = await Promise.all([unpack(`${at}detail.webp`).then(stack), unpack(`${at}normal.webp`).then(stack), relief ? unpack(`${at}height.webp`).then(stack) : stack(none), flat(`${at}foliage.webp`), flat(`${at}cloud.webp`)]);
}
// Soft shadow edges take five reads of the shadow map in three.js. On the small pixels of a phone three look the same
if (matchMedia('(pointer:coarse)').matches) { const C = THREE.ShaderChunk, k = 'shadowmap_pars_fragment'; C[k] = C[k].replace(/ \+\s*texture\( shadowMap, vec3\( shadowCoord\.xy \+ vogelDiskSample\( 3, 5, phi \)[\s\S]*?vogelDiskSample\( 4, 5, phi \) \* radius, shadowCoord\.z \) \)/, '').replaceAll(', 5, phi )', ', 3, phi )').replace(/\* 0\.2;/, '* .3333;'); }
const HASH = 'float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}\n';

// Haze picks up the sun's colour when you look toward it, and thickens near the ground
const HAZE = `#ifdef USE_FOG
{float fd=length(vViewPosition),ff=smoothstep(fogNear,fogFar,vFogDepth);vec3 vd=normalize(vW-cameraPosition);ff*=mix(1.,.72,smoothstep(10.,70.,vW.y));float sg=pow(max(dot(vd,uSun),0.),5.);
gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor+uSunC*sg*.55,min(1.,ff*(1.+sg*.35)));}
#endif`;
// Mirror strength for the screen-space reflections pass travels in alpha
const MIRROR = '{float nv=clamp(dot(normalize(normal),normalize(vViewPosition)),0.,1.);gl_FragColor.a=1.-uMirror*(.04+.96*pow(1.-nv,5.)+.25*metalnessFactor)*(1.-smoothstep(.12,.42,roughnessFactor));}\n';
const airUniforms = { uSun: U.sun, uSunC: U.sunC, uMirror: U.mirror };

let uber; export function surface() {
  if (uber) return uber; const P = [], Q = []; for (const k in LAYER) if (LAYER[k] < 20) { const v = T[k]; P[LAYER[k]] = new THREE.Vector4(...v.slice(0, 4)); Q[LAYER[k]] = v[4]; }
  uber = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide, envMapIntensity: 1 });
  uber.onBeforeCompile = s => {
    Object.assign(s.uniforms, { tD: { value: tex.detail }, tN: { value: tex.normal }, uP: { value: P }, uQ: { value: Q }, uNight: U.night, uWet: U.wetness, tH: { value: tex.height }, uRelief: U.relief, ...airUniforms });
    s.vertexShader = 'attribute vec2 auv;attribute float mat;varying vec2 vA;flat varying float vMat;varying vec3 vW;varying float vUp;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvA=auv;vMat=mat;vW=(modelMatrix*vec4(position,1.)).xyz;vUp=normal.y;');
    s.fragmentShader = `precision highp sampler2DArray;uniform sampler2DArray tD,tN;uniform vec4 uP[18];uniform float uQ[18];uniform sampler2DArray tH;uniform vec3 uSun,uSunC;uniform float uNight,uWet,uMirror,uRelief;varying vec2 vA;flat varying float vMat;varying vec3 vW;varying float vUp;\n${HASH}
      float gRough,gMetal,gNS,gPud=0.;vec3 gEm;vec2 gUV;float gL;\n` + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
      gEm=vec3(0.);gNS=0.;gMetal=0.;gL=0.;gUV=vA;
      if(vMat<19.5){int k=int(vMat+.5);vec4 P=uP[k];gUV=vA*P.y;gL=P.x;float cave=1.;
        float hl=k==2?0.:k==3?1.:k==5?2.:k==11?3.:-1.;if(uRelief>.5&&hl>-.5&&vViewPosition.z<16.){ // march into the height map, so joints and stones have real depth
          vec3 N0=normalize(vNormal)*(gl_FrontFacing?1.:-1.),a1=dFdx(-vViewPosition),a2=dFdy(-vViewPosition);vec2 b1=dFdx(gUV),b2=dFdy(gUV);vec3 c1=cross(a2,N0),c0=cross(N0,a1),Tt=normalize(c1*b1.x+c0*b2.x),Bt=normalize(c1*b1.y+c0*b2.y),V0=normalize(vViewPosition);
          float nv=max(dot(V0,N0),.22),dp=(k==11?.075:k==5?.022:.03)*(1.-smoothstep(9.,16.,vViewPosition.z)),lod=log2(max(length(b1),length(b2))*float(textureSize(tH,0).x));vec2 st=-vec2(dot(V0,Tt),dot(V0,Bt))/nv*dp*P.y/10.;float y=1.,h0=textureLod(tH,vec3(gUV,hl),lod).r;vec2 q=gUV;
          for(int i=0;i<10;i++){if(h0>=y)break;y-=.1;q+=st;h0=textureLod(tH,vec3(q,hl),lod).r;}gUV=q;cave=mix(1.,.62+.38*h0,1.-smoothstep(9.,16.,vViewPosition.z));}
        vec4 d=texture(tD,vec3(gUV,gL));float mac=texture(tD,vec3(gUV*.19+.37,1.)).r;
        float tone=d.r*2.;if(k<12||k==16)tone*=mix(1.,mac*2.,.55);
        if(k<6&&abs(vUp)<.5){tone*=mix(.68,1.,smoothstep(-.1,1.5,vW.y));}
        diffuseColor.rgb*=tone*cave;gRough=P.z+(d.g-.55)*.5;gMetal=P.w;gNS=uQ[k];float dry=k==4?-.035:0.;/*ROAD*/
        if((k==4||k==5||k==16)&&vUp>.5){float pud=smoothstep(.5,.62,dry+texture(tD,vec3(vA*.045,0.)).r+.35*(texture(tD,vec3(vA*.013+.2,1.)).r-.5))*uWet;gRough=mix(gRough,.06,pud);gNS*=1.-pud*.9;diffuseColor.rgb*=1.-.45*max(pud,uWet*.5);gPud=pud;}
      }else if(abs(vUp)>.6){gRough=.9;diffuseColor.rgb*=.8*texture(tD,vec3(vA*.2,1.)).r*2.;}
      else{ // a facade, floor by floor
        float st=vMat-20.,far=step(9.9,st);st-=far*10.;float sd=fract(st),id=floor(st);float S=far>.5?.42:1.;vec2 m=vA/S;vec3 wall=diffuseColor.rgb;
        vec2 cs=id<.5?vec2(2.3,2.75):id<1.5?vec2(1.5,2.9):id<2.5?vec2(4.6,2.8):vec2(1.9,2.75);vec2 c=floor(m/cs),f=fract(m/cs);vec2 w=fwidth(m/cs);float blur=clamp(max(w.x,w.y)*1.6-.35,0.,1.);
        vec2 lo=id<.5?vec2(.24,.2):id<1.5?vec2(.035,.2):id<2.5?vec2(.0,.3):vec2(.27,.14),hi=id<.5?vec2(.76,.78):id<1.5?vec2(.965,.985):id<2.5?vec2(1.,.86):vec2(.73,.9);
        vec2 e=max(w,vec2(.001));vec2 a=smoothstep(lo-e,lo+e,f)*(1.-smoothstep(hi-e,hi+e,f));float win=a.x*a.y;float cov=(hi.x-lo.x)*(hi.y-lo.y);win=mix(win,cov,blur);
        float r=h2(c+sd*917.),r2=h2(c.yx+sd*311.),fl=h2(vec2(c.y,sd*77.));if(id==1.)r=mix(r,h2(floor(c/vec2(4.,1.))+sd*53.),.8);float p=uNight*(id==1.?.46:.52)*(.45+1.1*fl);float lit=smoothstep(p+.04,p-.04,r);float dim=.3+.7*r2*r2;lit=mix(lit*dim,p*.5,blur);
        vec3 lc=mix(vec3(1.,.62,.28),r2>.72?vec3(.62,.82,1.):vec3(1.,.84,.6),r2);float room=.45+.55*smoothstep(0.,1.,f.y)*(.6+.4*h2(floor(f*vec2(3.,2.))+c));
        gEm=lc*lit*win*mix(room,.7,blur)*(far>.5?.62:.9);vec3 gl=mix(vec3(.05,.07,.1),vec3(.13,.17,.23),r2);if(id==1.)gl=mix(gl,wall*.55+vec3(.02,.04,.07),.6);
        float tn=texture(tD,vec3(vA*.24,id<.5&&sd>.5?2.:0.)).r*2.;if(id==3.){float sp=smoothstep(.2,.26,f.x)*(1.-smoothstep(.74,.8,f.x));wall*=mix(1.,.62,sp*(1.-blur));}
        if(id==1.)wall*=.6;diffuseColor.rgb=mix(wall*tn,gl,win);gRough=mix(.78,.07+.1*blur,win);gMetal=mix(0.,id==1.?.86:.7,win);if(id!=1.&&blur<.9){vec2 mu=smoothstep(vec2(.5)-e*.8-.018,vec2(.5)-e*.4,f)*(1.-smoothstep(vec2(.5)+e*.4,vec2(.5)+e*.8+.018,f));float bar=max(mu.x,mu.y*step(id,.5))*win*(1.-blur);diffuseColor.rgb=mix(diffuseColor.rgb,wall*.35,bar);gEm*=1.-bar;gMetal*=1.-bar;}
        if(far<.5){gUV=vA*.42;gL=2.;gNS=(id<.5&&sd>.5)?(1.-win)*.8:0.;}
      }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(gRough,.04,1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gMetal;')
      .replace('#include <normal_fragment_maps>', `if(gNS>.01){vec3 dp1=dFdx(-vViewPosition),dp2=dFdy(-vViewPosition);vec2 du1=dFdx(gUV),du2=dFdy(gUV);vec3 q1=cross(dp2,normal),q0=cross(normal,dp1);vec3 Tn=q1*du1.x+q0*du2.x,B=q1*du1.y+q0*du2.y;float dt=max(dot(Tn,Tn),dot(B,B));if(dt>0.){float sc=faceDirection*inversesqrt(dt);vec3 n=texture(tN,vec3(gUV,gL)).xyz*2.-1.;normal=normalize(Tn*(n.x*sc*gNS)+B*(n.y*sc*gNS)+normal*n.z);}}`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=gEm;')
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n' + MIRROR).replace('#include <fog_fragment>', HAZE);
  }; return uber;
}

// Windows you can look into: each pane ray-casts a small furnished room.
let winM; export function windowMat() {
  if (winM) return winM; winM = new THREE.MeshStandardMaterial({ color: '#0b1018', roughness: .07, metalness: .3, side: THREE.DoubleSide });
  winM.onBeforeCompile = s => {
    Object.assign(s.uniforms, airUniforms);
    s.vertexShader = 'attribute vec4 wuv;attribute vec3 wtan;attribute vec4 wcol;varying vec4 vWu;varying vec4 vWc;varying vec3 vVt;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWu=wuv;vWc=wcol;vec3 wp=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;vec3 wn=normalize(mat3(modelMatrix)*normal),wt=normalize(mat3(modelMatrix)*wtan);vVt=vec3(dot(wp,wt),dot(wp,cross(wn,wt)),-dot(wp,wn));');
    s.fragmentShader = `uniform float uMirror;varying vec4 vWu;varying vec4 vWc;varying vec3 vVt;\n${HASH}` + s.fragmentShader.replace('#include <emissivemap_fragment>', `
      {vec2 sz=vWu.zw;vec2 p=(vWu.xy-.5)*sz;vec3 d=normalize(vVt+1e-4);d.z=max(d.z,.05);float seed=vWc.a;vec2 R=vec2(sz.x*.5+.55+.5*seed,sz.y*.5+.22);float D=1.6+2.2*fract(seed*7.3);
       float tx=((d.x>0.?R.x:-R.x)-p.x)/d.x,ty=((d.y>0.?R.y:-R.y)-p.y)/d.y,tz=D/d.z;float t=min(tz,min(tx,ty));vec3 q=vec3(p,0.)+d*t;float dep=q.z/D;
       vec3 base=mix(vec3(.93,.86,.74),vec3(.72,.80,.82),step(.6,fract(seed*3.7)));vec3 c;if(t==tz){c=base;vec2 g=q.xy/R;float pic=step(abs(g.x-.3+.5*seed),.22)*step(abs(g.y-.2),.26);c=mix(c,mix(vec3(.5,.25,.2),vec3(.2,.35,.42),fract(seed*11.)),pic);float shelf=step(g.y,-.18-.25*fract(seed*5.));c=mix(c,vec3(.30,.20,.14)*(.7+.6*h2(floor(vec2(g.x*9.,g.y*7.))+seed*40.)),shelf);}
       else if(t==ty)c=d.y>0.?vec3(1.):vec3(.36,.24,.16);else c=base*.82;
       vec3 L=vec3((fract(seed*13.)-.5)*R.x,R.y*.72,D*.5);float at=1./(.35+dot(q-L,q-L)*.55);float bulb=smoothstep(.16,.10,length((vec3(p,0.)+d*dot(L-vec3(p,0.),d)-L)));
       float lit=step(.08,max(vWc.r,max(vWc.g,vWc.b)));vec3 e=c*vWc.rgb*at*1.5+vWc.rgb*bulb*3.;float cur=fract(seed*17.);float op=mix(.55,1.05,fract(seed*23.));float ed=abs(vWu.x-.5)*2.;float fold=.75+.25*sin(vWu.x*sz.x*34.);
       float cm=step(op,ed)*step(.35,cur);e=mix(e,vWc.rgb*fold*.42*mix(vec3(1.),vec3(1.,.75,.6),cur),cm);e*=lit;e+=(1.-lit)*vec3(.010,.013,.022)*(1.+c);totalEmissiveRadiance+=e;}`).replace('#include <opaque_fragment>', '#include <opaque_fragment>\n' + MIRROR);
  }; return winM;
}
// a light breeze: leaves move more the higher they are
export const sway = s => { s.uniforms.uT = U.t; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n{float k=smoothstep(.6,5.,position.y)*.055;vec3 q=position;transformed.x+=(sin(uT*1.1+q.z*.35)+.5*sin(uT*2.7+q.x*1.9+q.y))*k;transformed.z+=(cos(uT*.9+q.x*.4)+.5*sin(uT*3.1+q.z*2.1+q.y))*k*.7;}'); };
let leafM; export function leafMat() { if (leafM) return leafM; leafM = new THREE.MeshStandardMaterial({ map: tex.foliage, alphaTest: .42, side: THREE.DoubleSide, vertexColors: true, roughness: .75, envMapIntensity: .6 }); leafM.onBeforeCompile = s => { sway(s); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*.10;'); }; return leafM; }
