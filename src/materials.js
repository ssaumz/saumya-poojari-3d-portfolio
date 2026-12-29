// Surfaces, windows and foliage. One material draws every solid surface; a per-vertex layer number picks its texture.
import * as THREE from './three.js';
import { unpack } from './prep.js';
import { FACADE } from './facade.js';
import { CABIN } from './cabin.js';

export const LAYER = { plaster: 0, concrete: 1, brick: 2, stone: 3, asphalt: 4, paver: 5, snow: 6, wood: 7, metal: 8, smooth: 9, cloth: 10, cobble: 11, paint: 12, glass: 13, skin: 14, chrome: 15, wet: 16, dark: 17, interlock: 18, stained: 19, // 20+: whole facades drawn in the shader; +10 = far-away scale. 40: the glass of vehicles
  punched: 20, curtain: 21, ribbon: 22, piers: 23, farPunched: 30, farCurtain: 31, farRibbon: 32, farPiers: 33, cabin: 40 };
//            texture, tiles per unit, roughness, metalness   then normal strength
const T = { plaster: [0, .3, .84, 0, .7], concrete: [1, .33, .8, 0, .8], brick: [2, .34, .84, 0, 1], stone: [3, .3, .78, 0, .9], asphalt: [4, .3, .84, 0, 1], paver: [5, .3, .72, 0, 1], snow: [6, .4, .62, 0, .9], wood: [7, .7, .66, 0, .9], metal: [8, .5, .44, .7, .5], smooth: [9, .3, .5, 0, 0], cloth: [10, 1.4, .92, 0, .6], cobble: [11, .4, .85, 0, 1],
  paint: [9, .3, .2, .1, 0], glass: [9, .3, .05, .35, 0], skin: [9, .3, .55, 0, 0], chrome: [9, .3, .16, 1, 0], wet: [4, .3, .16, 0, .45], dark: [9, .3, .75, 0, 0], interlock: [12, .8, .8, 0, 1], stained: [13, .26, .86, 0, .9] };
export const U = { night: { value: .5 }, t: { value: 0 }, wetness: { value: 0 }, grime: { value: .3 }, sun: { value: new THREE.Vector3(0, 1, 0) }, sunC: { value: new THREE.Color('#000') }, mirror: { value: 0 }, relief: { value: 1 } };
export const tex = {};
// relief: whether joints and stones get real depth up close
export async function loadTextures(renderer, { small, relief }) { // phones get half-size files: a quarter of the download and memory
  const at = `textures/${small ? 'small/' : ''}`, stack = (data, w, layers, format) => { const t = new THREE.DataArrayTexture(data, w, w, layers); t.format = format; t.unpackAlignment = 1; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); t.needsUpdate = true; t.onUpdate = () => { t.image.data = null; t.onUpdate = null; }; return t; };
  const picture = async u => { const i = new Image(); i.src = u; await i.decode(); return i; }, flat = i => { const t = new THREE.Texture(i); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; return t; };
  U.relief.value = relief ? 1 : 0; const [S, ...I] = await Promise.all([unpack(at), ...['foliage', 'cloud'].map(n => picture(`${at}${n}.webp`))]), dot = document.createElement('canvas'), [foliage, cloud] = I.map(flat); dot.width = dot.height = 1; const g = dot.getContext('2d'); g.fillStyle = '#a08c74'; g.fillRect(0, 0, 1, 1); const rooms = flat(dot), skyline = flat(dot);
  Object.assign(tex, { detail: stack(S.scan, S.w, S.layers, THREE.RGBAFormat), normal: stack(S.nor, S.w, S.layers, THREE.RGFormat), foliage, cloud, rooms, skyline });
  let on; pictures = () => (on ||= Promise.all([['rooms', rooms], ['skyline', skyline]].map(async ([n, t]) => { const i = await picture(`${at}${n}.webp`); t.dispose(); t.image = i; t.needsUpdate = true; renderer.initTexture(t); })).catch(() => { on = null; })); // without them the windows are plain, and nothing else changes
}
// The photographs behind the windows and the far skyline are not in the opening view. They follow once it is up, and a city waits for them
export let pictures = async () => {};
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
    Object.assign(s.uniforms, { tD: { value: tex.detail }, tN: { value: tex.normal }, tR: { value: tex.rooms }, uP: { value: P }, uQ: { value: Q }, uNight: U.night, uWet: U.wetness, uGrime: U.grime, uT: U.t, uRelief: U.relief, ...airUniforms });
    s.vertexShader = 'attribute vec2 auv;attribute float mat;varying vec2 vA;flat varying float vMat;varying vec3 vW;varying float vUp;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvA=auv;vMat=mat/1024.;vW=(modelMatrix*vec4(position,1.)).xyz;vUp=normal.y;');
    s.fragmentShader = `precision highp sampler2DArray;uniform sampler2DArray tD,tN;uniform sampler2D tR;uniform vec4 uP[20];uniform float uQ[20];uniform vec3 uSun,uSunC;uniform float uNight,uWet,uGrime,uT,uMirror,uRelief;varying vec2 vA;flat varying float vMat;varying vec3 vW;varying float vUp;\n${HASH}
      float gRough,gMetal,gNS,gPud=0.;vec3 gEm,gBend;vec2 gUV;float gL;\n` + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
      gEm=gBend=vec3(0.);gNS=0.;gMetal=0.;gL=0.;gUV=vA;
      if(vMat<19.5){int k=int(vMat+.5);vec4 P=uP[k];gUV=vA*P.y;gL=P.x;bool rock=k==2||k==3||k==5||k==11||k==18;float near_=1.-smoothstep(9.,16.,vViewPosition.z);
        if(rock&&uRelief>.5&&near_>0.){ // march into the height map, so joints and stones have real depth
          vec3 N0=normalize(vNormal)*(gl_FrontFacing?1.:-1.),a1=dFdx(-vViewPosition),a2=dFdy(-vViewPosition);vec2 b1=dFdx(gUV),b2=dFdy(gUV);vec3 c1=cross(a2,N0),c0=cross(N0,a1),Tt=normalize(c1*b1.x+c0*b2.x),Bt=normalize(c1*b1.y+c0*b2.y),V0=normalize(vViewPosition);
          float nv=max(dot(V0,N0),.22),dp=(k==11?.06:k==5?.02:k==3?.03:.014)*near_,lod=log2(max(length(b1),length(b2))*float(textureSize(tD,0).x));vec2 st=-vec2(dot(V0,Tt),dot(V0,Bt))/nv*dp*P.y/10.;float y=1.,h0=textureLod(tD,vec3(gUV,gL),lod).a;vec2 q=gUV;
          for(int i=0;i<10;i++){if(h0>=y)break;y-=.1;q+=st;h0=textureLod(tD,vec3(q,gL),lod).a;}gUV=q;}
        vec4 d=texture(tD,vec3(gUV,gL));float mac=texture(tD,vec3(gUV*.19+.37,14.)).r;
        float tone=d.r*2.;bool plain=k<12||k==16||k>17;if(plain)tone*=mix(1.,mac*2.,.55);if(rock)tone*=.82+.18*d.a;
        if(plain&&k!=6&&vViewPosition.z<7.)tone*=1.+(texture(tD,vec3(gUV*4.7+.2,k==4||k==16?4.:1.)).r-.5)*.75*(1.-smoothstep(3.,7.,vViewPosition.z)); // finer grain close to the lens
        if((k<4||k==19)&&abs(vUp)<.5){ // rain runs down walls and leaves streaks, dirt splashes up from the pavement
          float run=smoothstep(.5,.62,texture(tD,vec3(vA.x*.31,vA.y*.017,14.)).b+(mac-.5)*.35),foot=1.-smoothstep(-.1,1.7+2.*(mac-.5),vW.y);tone*=1.-uGrime*(.42*run+.12*(1.-d.a));tone*=1.-foot*(.24+.22*uGrime);}
        diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.2126,.7152,.0722))),diffuseColor.rgb,min(d.b*2.,1.5));
        diffuseColor.rgb*=tone;gRough=P.z+(d.g-.55)*.5;gMetal=P.w;gNS=uQ[k];float dry=k==4?-.035:0.;/*ROAD*/
        if((k==4||k==5||k==16||k==18)&&vUp>.5){float pud=smoothstep(.5,.62,dry+texture(tD,vec3(vA*.045,14.)).b+.35*(texture(tD,vec3(vA*.013+.2,14.)).r-.5))*uWet;gRough=mix(gRough,.06,pud);gNS*=1.-pud*.9;diffuseColor.rgb*=1.-.45*max(pud,uWet*.5);gPud=pud;}
      }else if(abs(vUp)>.6&&vMat<39.5){gRough=.9;diffuseColor.rgb*=.8*texture(tD,vec3(vA*.2,14.)).r*2.;}
      else if(vMat>39.5)${CABIN}
      else ${FACADE}
      `)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(gRough,.04,1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gMetal;')
      .replace('#include <normal_fragment_maps>', `normal=normalize(normal+gBend);if(gNS>.01){vec3 dp1=dFdx(-vViewPosition),dp2=dFdy(-vViewPosition);vec2 du1=dFdx(gUV),du2=dFdy(gUV);vec3 q1=cross(dp2,normal),q0=cross(normal,dp1);vec3 Tn=q1*du1.x+q0*du2.x,B=q1*du1.y+q0*du2.y;float dt=max(dot(Tn,Tn),dot(B,B));if(dt>0.){float sc=faceDirection*inversesqrt(dt);vec3 n=vec3(texture(tN,vec3(gUV,gL)).xy*2.-1.,1.);n.z=sqrt(max(.05,1.-dot(n.xy,n.xy)));normal=normalize(Tn*(n.x*sc*gNS)+B*(n.y*sc*gNS)+normal*n.z);}}`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=gEm;')
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\nif(vMat<19.5||vMat>39.5)' + MIRROR + 'else gl_FragColor.a=1.;').replace('#include <fog_fragment>', HAZE); // what tall facades mirror is mostly out of the picture: they only use the photographed surroundings
  }; return uber;
}

// Windows at street level. Homes and lobbies show a photographed room, shops are ray-cast: a small room with stock on its shelves.
// Stock on a shop's shelves: rows of boxes, jars and folded cloth in one family of colours. p: metres from the left and from the floor
const GOODS = `vec3 goods(vec2 p,float H,float seed){float rh=.40+.12*fract(seed*9.),k=floor(p.y/rh),y=fract(p.y/rh)*rh;vec3 c=vec3(.17,.13,.11);float kind=floor(fract(seed*7.+k*.37)*3.);float wd=kind<.5?.15:kind<1.5?.095:.34;float n=floor(p.x/wd+h2(vec2(k,seed*9.))),x=fract(p.x/wd+h2(vec2(k,seed*9.)));float a=h2(vec2(n,k)+seed*37.),b=h2(vec2(n+7.,k)+seed*11.);
  float top=rh*(kind<.5?.5+.36*a:kind<1.5?.62+.08*a:.3+.4*a);vec3 hue=.5+.5*cos(6.283*(vec3(0.,.28,.55)+fract(seed*3.)+.22*floor(b*4.)));vec3 it=mix(vec3(dot(hue,vec3(.33))),hue,.5)*(.32+.5*a);if(kind>1.5)it*=.72+.28*step(.22,fract(y*16.));else if(kind>.5)it=mix(it,vec3(.75,.7,.6),step(top*.72,y));else it=mix(it,vec3(.82,.79,.72),step(abs(y-top*.5),top*.16));
  float in_=step(y,top)*step(.05,x)*step(x,.95)*step(.12,b);it*=.62+.55*sin(3.1416*clamp(x,0.,1.));c=mix(c,it,in_);c*=.55+.6*y/rh;if(y>rh-.035)c=vec3(.42,.33,.25);if(p.y>H-.45)c=vec3(.7,.64,.55);return c;}
`;
let winM; export function windowMat() {
  if (winM) return winM; winM = new THREE.MeshStandardMaterial({ color: '#0b1018', roughness: .07, metalness: .3, side: THREE.DoubleSide });
  winM.onBeforeCompile = s => {
    Object.assign(s.uniforms, airUniforms, { tR: { value: tex.rooms } });
    s.vertexShader = 'attribute vec4 wuv;attribute vec3 wtan;attribute vec4 wcol;varying vec4 vWu;varying vec4 vWc;varying vec3 vVt;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWu=wuv;vWc=wcol;vec3 wp=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;vec3 wn=normalize(mat3(modelMatrix)*normal),wt=normalize(mat3(modelMatrix)*wtan);vVt=vec3(dot(wp,wt),dot(wp,cross(wn,wt)),-dot(wp,wn));');
    s.fragmentShader = `uniform float uMirror;uniform sampler2D tR;varying vec4 vWu;varying vec4 vWc;varying vec3 vVt;\n${HASH}${GOODS}` + s.fragmentShader.replace('#include <emissivemap_fragment>', `
      {vec2 sz=vWu.zw,p=(vWu.xy-.5)*sz;vec3 d=normalize(vVt+1e-4),e;d.z=max(d.z,.05);float seed=vWc.a,power=max(vWc.r,max(vWc.g,vWc.b)),big=step(1.75,sz.x)*step(1.85,sz.y),shop=big*step(1.15,power),lit=step(.08,power),grey=dot(vWc.rgb,vec3(.34,.56,.1));
       if(shop>.5){vec2 R=vec2(sz.x*.5+.55+.5*seed,sz.y*.5+.22);float D=1.6+2.2*fract(seed*7.3),tx=((d.x>0.?R.x:-R.x)-p.x)/d.x,ty=((d.y>0.?R.y:-R.y)-p.y)/d.y,tz=D/d.z,t=min(tz,min(tx,ty));vec3 q=vec3(p,0.)+d*t;float dep=q.z/D,pxl=length(fwidth(q.xy));vec3 base=mix(mix(vec3(.93,.86,.74),vec3(.72,.80,.82),step(.6,fract(seed*3.7))),vec3(.9,.87,.8),.6),c;
         if(t==ty)c=d.y>0.?vec3(1.)+1.6*step(abs(fract(q.x*.55+.5)-.5),.07)*step(abs(fract(q.z*.8)-.5),.4):vec3(.46,.42,.38)*(.8+.2*step(.03,fract(q.x*1.6))*step(.03,fract(q.z*1.6)));
         else{bool back=t==tz;c=mix(base*(back?.55:.5),goods(back?q.xy+vec2(0.,R.y):vec2(q.z*1.1+3.,q.y+R.y),2.*R.y,seed+(back?0.:.31)),1.-smoothstep(.05,.16,pxl))*(.62+.38*smoothstep(0.,.35,min(q.y+R.y,R.x-abs(q.x))));}
         float z1=D*(.42+.2*fract(seed*41.));vec2 g=(vec3(p,0.)+d*(z1/d.z)).xy;if(z1/d.z<t){vec3 kc=mix(vec3(.42,.28,.19),vec3(.62,.60,.56),step(.5,fract(seed*5.7)));float on=step(g.y+R.y,1.02)*step(abs(g.x+.4*(seed-.5)),R.x*.62);vec2 m=vec2(g.x-R.x*(fract(seed*19.)-.5)*.9,g.y+R.y); // the counter, and someone behind it
           float body=step(.3,fract(seed*53.))*max(1.-smoothstep(.0,.02+pxl,length((m-vec2(0.,1.60))*vec2(1.,.82))-.105),1.-smoothstep(.0,.02+pxl,length(max(abs(m-vec2(0.,1.02))-vec2(.10+.05*smoothstep(1.44,1.2,m.y),.36),0.))-.09));vec3 bc=m.y>1.47?mix(vec3(.07,.05,.045),vec3(.45,.28,.20),step(m.y,1.62)):.12+.4*vec3(fract(seed*71.),fract(seed*83.),fract(seed*97.));
           c=mix(c,bc*(.75+.25*smoothstep(-.2,.15,m.x)),body);c=mix(c,kc*(.55+.45*smoothstep(0.,.9,g.y+R.y))*(1.-.35*step(.96,fract(g.x*1.4))),on);if(body>.5||on>.5)q=vec3(g,z1);}
         vec3 L=vec3((fract(seed*13.)-.5)*R.x,R.y*.72,D*.5),lamp_=mix(vWc.rgb,grey*vec3(1.05,1.,.9),.5);e=lamp_*(c*1.3/(.35+dot(q-L,q-L)*.55)+3.*smoothstep(.16,.10,length((vec3(p,0.)+d*dot(L-vec3(p,0.),d)-L))));}
       else{float D=big>.5?3.4:2.4,pick=floor(fract(seed*7.3)*16.)+16.*big,flip=step(.5,fract(seed*23.));vec2 q=.45*(p+d.xy/d.z*D)/D,o_=max(abs(q)-.44,0.);q=.5+clamp(q,-.48,.48);q.x=mix(q.x,1.-q.x,flip);float lod=clamp(log2(float(textureSize(tR,0).x)/(17.8*D)*length(fwidth(p))*.8),0.,4.);lod=max(lod,min(4.6,7.*max(o_.x,o_.y))); // past the edge of the picture come the plain side walls
        
         e=textureLod(tR,vec2((mod(pick,8.)+q.x)/8.,1.-(floor(pick/8.)+1.-q.y)/4.),lod).rgb*mix(vWc.rgb,grey*vec3(1.08,1.,.88),big*.6)*mix(1.25,1.5,big);
         float open_=mix(.55,1.05,fract(seed*23.)),cur=fract(seed*17.),cm=step(open_,abs(vWu.x-.5)*2.)*step(.35,cur)*(1.-big);e=mix(e,vWc.rgb*(.75+.25*sin(vWu.x*sz.x*34.))*.42*mix(vec3(1.),vec3(1.,.75,.6),cur),cm);} // curtains, half drawn
       totalEmissiveRadiance+=e*lit+(1.-lit)*vec3(.014,.018,.03);}`).replace('#include <opaque_fragment>', '#include <opaque_fragment>\n' + MIRROR);
  }; return winM;
}
// a light breeze: leaves move more the higher they are
export const sway = s => { s.uniforms.uT = U.t; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n{float k=smoothstep(.6,5.,position.y)*.055;vec3 q=position;transformed.x+=(sin(uT*1.1+q.z*.35)+.5*sin(uT*2.7+q.x*1.9+q.y))*k;transformed.z+=(cos(uT*.9+q.x*.4)+.5*sin(uT*3.1+q.z*2.1+q.y))*k*.7;}'); };
let leafM; export function leafMat() { if (leafM) return leafM; leafM = new THREE.MeshStandardMaterial({ map: tex.foliage, alphaTest: .42, side: THREE.DoubleSide, vertexColors: true, roughness: .75, envMapIntensity: .6 }); leafM.onBeforeCompile = s => { sway(s); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*.06;'); }; return leafM; }
