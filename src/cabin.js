// The glass of cars, buses and trains, with what is behind it: rows of seats, and the street through the windows on the other side.
// vA: metres along the glass and up from its lower edge. The colour says which window it is: red = at the side, green = how bright
// the lights inside are (only buses and trains have them on), blue without green = at the back.
export const CABIN = `{
  bool side=vColor.r>.5,big=vColor.g>.004;float lit=vColor.g,wide=big?(side?2.2:7.):(side?1.3:2.2),H=big?1.05:.44;
  vec3 Vw=normalize(vW-cameraPosition),Nw=inverseTransformDirection(normalize(vNormal)*(gl_FrontFacing?1.:-1.),viewMatrix),Tw=normalize(vec3(Nw.z,0.,-Nw.x)+vec3(1e-5,0.,0.));float along=dot(vW,Tw);if(dFdx(vA.x)*dFdx(along)+dFdy(vA.x)*dFdy(along)<0.)Tw=-Tw;
  if(!side)Nw=normalize(vec3(Nw.x,0.,Nw.z)); // a raked windscreen still looks along the car
  vec3 d=vec3(dot(Vw,Tw),Vw.y,max(-dot(Vw,Nw),.15));vec2 w=fwidth(vA)*1.2+.004,o=vA+d.xy/d.z*wide;
  float open_=smoothstep(.02,.02+w.y,o.y)*(1.-smoothstep(H*.84,H*.84+w.y,o.y))*(side?smoothstep(.05,.05+w.x,abs(fract(o.x/(big?1.35:.87)+.34)-.5)*(big?1.35:.87)):1.-smoothstep(.55,.55+w.x,abs(o.x)));vec3 out_=vec3(.12);
  #ifdef USE_FOG
  out_=fogColor*.7;
  #endif
  vec3 c=mix(vec3(.012,.012,.014),out_,open_*(big?.25:1.));if(big)c+=lit*mix(vec3(.20,.18,.14)*(.4+.6*clamp(o.y/H,0.,1.)),vec3(.95,.9,.78),smoothstep(H*1.05,H*1.12,o.y)*step(o.y,H*1.3))*(1.-open_*.7);
  for(int i=0;i<2;i++){float z=i==0?(big?1.7:side?1.:1.75):(big?.55:side?.36:.85);vec2 q=vA+d.xy/d.z*z;float u,b,h;
    if(side){float p=big?.82:.86;u=abs((fract((q.x+.24+.22*q.y)/p+.5)-.5)*p);b=.075;h=.05;}else{u=abs(abs(q.x)-(big?.62:.36));b=.22;h=.11;} // backs and headrests
    float s=max((1.-smoothstep(b,b+w.x,u))*(1.-smoothstep(.15,.15+w.y,q.y)),(1.-smoothstep(h,h+w.x,u))*(1.-smoothstep(.31,.31+w.y,q.y)));if(big&&side){float n=floor(q.x/.82+float(i)*17.),who=h2(vec2(n,floor(vMat*7.)));vec2 m=vec2((fract(q.x/.82)-.42)*.82,q.y);s=max(s,step(.55,who)*max(1.-smoothstep(.09,.09+w.x,length((m-vec2(0.,.44+.06*who))*vec2(1.,.82))),(1.-smoothstep(.13,.13+w.x,abs(m.x+.03)))*(1.-smoothstep(.31,.33+w.y,m.y+abs(m.x)*.4))));}
    c=mix(c,big?vec3(.016,.018,.026)*(.6+lit):vec3(.022,.021,.022),s);}
  gEm=c;diffuseColor.rgb=big?vec3(.07,.08,.09):vec3(.12,.135,.15);gMetal=1.;gRough=.05;
}`;
