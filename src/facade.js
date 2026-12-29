// Facades of tall buildings, drawn in the shader: the walls are plain boxes, everything on them happens here.
// Each window shows one of 32 photographed rooms (textures/rooms.webp), seen from where the camera is.
export const KIND = { punched: 0, curtain: 1, ribbon: 2, piers: 3, farPunched: 0, farCurtain: 1, farRibbon: 2, farPiers: 3 };
const fr = v => v - Math.floor(v);
// How wide and how high one window is, in metres. The shader below works out the same from the same number
export function cell(kind, seed) { const id = KIND[kind], S = kind.startsWith('far') ? .42 : 1, a = fr(seed * 7.31), c = fr(seed * 13.7); return id === 1 ? [(a < .35 ? 1.2 : a < .75 ? 1.5 : 2.4) * S, (3.5 + .5 * c) * S] : id === 2 ? [4.5 * S, 3.4 * S] : id === 3 ? [1.9 * S, 3.1 * S] : [(1.9 + a) * S, 3 * S]; }

export const FACADE = `{
  float st=vMat-20.,far=step(9.9,st);st-=far*10.;float sd=fract(st),id=floor(st),S=far>.5?.42:1.,k1=fract(sd*7.31),k2=fract(sd*13.7),k3=fract(sd*29.3);bool curtain=id==1.,office=curtain||id==2.;vec2 m=vA/S;vec3 wall=diffuseColor.rgb;
  vec2 cs=curtain?vec2(k1<.35?1.2:k1<.75?1.5:2.4,3.5+.5*k2):id==2.?vec2(4.5,3.4):id==3.?vec2(1.9,3.1):vec2(1.9+k1,3.);
  vec2 c=floor(m/cs),f=fract(m/cs),px=fwidth(m),w=px/cs;float blur=clamp(max(w.x,w.y)*1.7-.4,0.,1.);
  // where the glass is
  float wide=mix(.24,.13,step(.6,k2));vec2 lo=curtain?vec2(0.,k3<.3?.02:.24):id==2.?vec2(0.,.3):id==3.?vec2(.2,.2):vec2(wide,.2),hi=curtain?vec2(1.,.985):id==2.?vec2(1.,.86):id==3.?vec2(.8,.88):vec2(1.-wide,.8);
  vec2 e=max(w,vec2(.001)),a=smoothstep(lo-e,lo+e,f)*(1.-smoothstep(hi-e,hi+e,f));if(lo.x==0.)a.x=1.;float win=mix(a.x*a.y,(hi.x-lo.x)*(hi.y-lo.y),blur);
  // the bars between the panes
  float n=id==2.?3.:id==0.&&k3>.35?2.:1.,bw=curtain?(k1<.35?.1:.055):.05,bx=abs(fract(f.x*n+.5)-.5)*cs.x/n,by=id==0.?abs(f.y-.5)*cs.y:curtain?min(f.y,1.-f.y)*cs.y:9.;if(n==1.&&!curtain)bx=9.;if(curtain&&lo.y>.1)by=min(by,abs(f.y-lo.y)*cs.y);
  float bar=max(1.-smoothstep(bw-px.x,bw+px.x,bx),1.-smoothstep(.04-px.y,.04+px.y,by));bar=mix(bar,curtain?bw*2./cs.x+.03:.06,blur);
  float mech=curtain&&k3>.45&&mod(c.y+floor(k2*9.),13.+floor(k1*7.))<1.?1.:0.; // a floor of machines, behind louvres
  // which way the camera looks through the wall
  vec3 Vw=normalize(vW-cameraPosition),Nw=inverseTransformDirection(normalize(vNormal)*(gl_FrontFacing?1.:-1.),viewMatrix),Tw=normalize(vec3(Nw.z,0.,-Nw.x)+vec3(1e-5,0.,0.));float along=dot(vW,Tw);if(dFdx(vA.x)*dFdx(along)+dFdy(vA.x)*dFdy(along)<0.)Tw=-Tw;
  vec3 d=vec3(dot(Vw,Tw),Vw.y,max(-dot(Vw,Nw),.12));
  // the room behind it: offices run past several panes
  vec2 rs=curtain?vec2(cs.x*(k1<.35?4.:k1<.75?3.:2.),cs.y):cs,R=floor(m/rs),p=(fract(m/rs)-.5)*rs;float r1=h2(R+sd*917.),r2=h2(R.yx+sd*311.),r3=h2(R+sd*77.),storey=h2(vec2(R.y,sd*77.));
  if(r3>.86)r1=h2(R+sd*917.+floor(uT*.011+r2*9.)); // now and then someone comes home
  if(office)r1=mix(r1,h2(vec2(floor(R.x/3.),R.y)+sd*53.),.7);float share=uNight*(office?.5:.42)*(.35+1.3*storey)*(1.-mech),lit=smoothstep(share+.03,share-.03,r1),dim=.22+.78*r2*r2;
  float D=office?3.6:2.8,k=128./(2.22*D)*max(px.x,px.y),lod=clamp(log2(k*float(textureSize(tR,0).x)/1024.),0.,4.);vec2 q=.45*(p+d.xy/d.z*D)/D,past=max(abs(q)-.44,0.);q=.5+clamp(q,-.48,.48);lod=max(lod,min(4.6,7.*max(past.x,past.y)));if(r3>.5)q.x=1.-q.x;float pick=floor(r3*97.)*7.+floor(r2*31.);pick=mod(pick,16.)+(office?16.:0.);
  vec3 room=share<=0.?vec3(0.):textureLod(tR,vec2((mod(pick,8.)+q.x)/8.,1.-(floor(pick/8.)+1.-q.y)/4.),lod).rgb;
  vec3 lamp=office?mix(vec3(1.,.9,.74),vec3(.86,.96,1.),step(.45,r2)):mix(vec3(1.,.74,.45),vec3(1.,.9,.74),r2);
  float bl=step(office?.72:.42,r2)*(.15+.75*h2(c*(office?0.:1.)+R+sd*41.)),v=(f.y-lo.y)/(hi.y-lo.y),pull=smoothstep(-w.y,w.y,v-(1.-bl))*(1.-blur*.6); // blinds, let down by a different amount in every room
  float slat=office?.8+.2*sin(f.y*cs.y*62.)*(1.-smoothstep(.02,.05,px.y)):.86+.14*sin(f.x*cs.x*38.)*(1.-smoothstep(.03,.08,px.x));
  vec3 inside=mix(room*1.25*lamp,lamp*(office?.34:.42)*slat,pull)*mix(lit*dim,share*.45,blur*.75);
  // glass: every tower has its own tint, and no two panes hang quite in one plane
  vec3 tint=k2<.2?vec3(.24,.33,.42):k2<.38?vec3(.2,.31,.32):k2<.56?vec3(.36,.39,.42):k2<.7?vec3(.13,.22,.36):k2<.84?vec3(.27,.23,.19):vec3(.15,.17,.2);
  float sharp=1.-blur;vec3 gl=curtain?tint*(.86+.28*h2(c+sd*19.)):vec3(.13,.16,.19)*(.7+.6*r2);gl=mix(gl,vec3(.34,.33,.3)*slat,pull*(1.-lit)*.6);
  vec2 tl=(vec2(h2(c+sd*31.),h2(c.yx+sd*61.))-.5)*(curtain?.022:.03)+(f-.5)*vec2(.012,-.01);gBend=((viewMatrix*vec4(Tw,0.)).xyz*tl.x+(viewMatrix*vec4(0.,tl.y,0.,0.)).xyz)*win*sharp;
  gRough=.07+.13*blur;gMetal=curtain?.95:.75;
  if(curtain){ // between the storeys the glass has a dark panel behind it
    vec3 metal=k3<.5?vec3(.42,.44,.46):vec3(.07,.075,.085);float edge=mix(1.,.72+.28*smoothstep(bw,bw+.22,bx),sharp*step(k1,.35));gl*=edge;inside*=edge;
    vec3 panel=mix(tint*.55,metal*(.55+.45*step(.4,fract(f.y*cs.y*5.))),mech);win=mix(win,0.,mech);diffuseColor.rgb=mix(panel,gl,win);gRough=mix(gRough+.12+.2*mech,gRough,win);
    diffuseColor.rgb=mix(diffuseColor.rgb,metal,bar);gRough=mix(gRough,.36,bar);gEm=inside*win*(1.-bar);
  }else{
    bool brick=sd>.5&&id!=2.;float L=brick?2.:k3>.5?3.:1.;vec4 td=blur>.98?vec4(.5,.5,.5,1.):texture(tD,vec3(vA*(brick?.34:.3),L));wall*=td.r*2.*mix(1.,.84+.16*td.a,sharp);if(brick)wall=mix(vec3(dot(wall,vec3(.2126,.7152,.0722))),wall,min(td.b*2.,1.5));
    float band=mod(c.y,4.+floor(k1*4.))<1.?1.-smoothstep(.07-w.y,.07+w.y,f.y):0.;wall*=1.+.3*band*sharp; // a course of lighter stone
    if(id==3.){float sp=smoothstep(.2-e.x,.2+e.x,f.x)*(1.-smoothstep(.8-e.x,.8+e.x,f.x));wall*=mix(1.,.5+.12*step(.5,fract(f.y*8.)),mix(sp,.6,blur));} // panels set back between the piers
    if(sharp>.02){float under=smoothstep(lo.x-.05,lo.x,f.x)*(1.-smoothstep(hi.x,hi.x+.05,f.x)),sill=under*smoothstep(lo.y-.045-e.y,lo.y-.045,f.y)*(1.-smoothstep(lo.y-e.y,lo.y,f.y)),run=under*(1.-smoothstep(lo.y-.05,lo.y,f.y))*smoothstep(-.2,lo.y,f.y),soot=texture(tD,vec3(vA.x*.31,vA.y*.017,14.)).b;
      wall*=1.-sharp*uGrime*(.8*run*soot+.45*smoothstep(.48,.62,soot));wall=mix(wall,wall*1.5+.03,sill*sharp);
      float reveal=(hi.y-f.y)*cs.y,side=(d.x>0.?f.x-lo.x:hi.x-f.x)*cs.x,deep=.16,shade=min(1.,step(reveal,deep*max(0.,d.y)/d.z)+step(side,deep*abs(d.x)/d.z)*(id==2.?0.:1.))*sharp*a.x*a.y; // the wall is thick: its edge shows round the glass
      gl=mix(gl,wall*.55,shade);gMetal*=1.-shade;gRough=mix(gRough,.8,shade);inside*=1.-shade*.85;bar*=1.-shade;}
    gl=mix(gl,vec3(.09,.09,.1),bar);diffuseColor.rgb=mix(wall,gl,win);gRough=mix(.8,gRough+.25*bar,win);gMetal=mix(0.,gMetal*(1.-bar),win);gEm=inside*win*(1.-bar);
    if(far<.5){gUV=vA*(brick?.34:.3);gL=L;gNS=(1.-win)*.8;}
  }
}`;
