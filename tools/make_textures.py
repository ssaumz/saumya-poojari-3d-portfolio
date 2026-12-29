"""Generates the surface textures (tileable, original). python3 tools/make_textures.py
detail.webp: R tone, G roughness, B unused   normal.webp: tangent-space normals   height.webp: relief. 512px per layer, stacked."""
import numpy as np, cv2
N=512; rs=np.random.RandomState(7); Y,X=np.mgrid[0:N,0:N].astype(np.float32)/N
def noise(b,seed=0,lo=1,hi=256):
    r=np.random.RandomState(seed); f=np.fft.fft2(r.randn(N,N)); k=np.hypot(*np.meshgrid(np.fft.fftfreq(N)*N,np.fft.fftfreq(N)*N)); k[0,0]=1
    f*=k**(-b/2.)*(k>=lo)*(k<=hi); a=np.real(np.fft.ifft2(f)); return ((a-a.mean())/a.std()).astype(np.float32)
sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def bricks(nx,ny,gap,off=.5,seed=1):
    v=Y*ny; row=np.floor(v); u=X*nx+off*(row%2); col=np.floor(u)%nx; fu,fv=u%1,v%1
    ex=np.minimum(fu,1-fu)*N/nx; ey=np.minimum(fv,1-fv)*N/ny; m=sm(gap*.5,gap*1.6,np.minimum(ex,ey)); t=np.random.RandomState(seed).rand(ny+1,nx+1)[row.astype(int),col.astype(int)]; return m,t
def cracks(n,seed,w):
    p=np.random.RandomState(seed).rand(n,2)*N; pts=np.concatenate([p+[a,b] for a in(-N,0,N) for b in(-N,0,N)]); from scipy.spatial import cKDTree
    q=np.stack([X.ravel()*N+noise(3,seed+5,2,40).ravel()*5,Y.ravel()*N+noise(3,seed+6,2,40).ravel()*5],1); d,_=cKDTree(pts).query(q,2); return sm(0,w,(d[:,1]-d[:,0]).reshape(N,N))
L=[]; HT=[]
def add(tone,rough,h,s): 
    HT.append(h)
    gx=(np.roll(h,-1,1)-np.roll(h,1,1))*s; gy=(np.roll(h,-1,0)-np.roll(h,1,0))*s; n=np.stack([-gx,gy,np.ones_like(gx)],-1); n/=np.linalg.norm(n,axis=-1,keepdims=True); L.append((np.clip(tone,0,1),np.clip(rough,0,1),n))
f=noise(1.2,1,8); g=noise(2.4,2,2,60); v=noise(2,3,1,40)
streak=cv2.GaussianBlur(np.tile(noise(1.2,4,3,60)[:1],(N,1)),(0,0),2)*sm(-1,1.5,g)
add(.5+.018*f+.04*g-.05*np.clip(streak,0,2),.6+.05*g, f*.35+g*.8+noise(1.6,9,20)*.3,.35)                                  #0 plaster
j=np.minimum(sm(0,3,np.minimum(X,1-X)*N),sm(0,3,np.minimum(Y,1-Y)*N)); add((.5+.03*f+.055*g)*(.75+.25*j),.62+.06*g,f*.25+j*1.5,.5) #1 concrete
m,t=bricks(8,20,2.4); add(m*(.36+.24*t+.03*f)+(1-m)*(.62+.03*f),.72+.1*(1-m),m*2.2+f*.28*m+t*.4,.8)                         #2 brick
m,t=bricks(4,8,3.2,seed=3); add(m*(.43+.13*t+.03*f+.03*g)+(1-m)*.3,.66+.05*f,m*2.6+f*.35+g*.5,.7)                           #3 ashlar stone
a=noise(.15,6,40); c=cracks(9,3,2.2); add((.47+.055*a+.05*g)*(.6+.4*c),.58+.08*a+.13*g,a*.55+c*1.2,.75)                      #4 asphalt
m,t=bricks(4,4,2.6,off=0,seed=5); add(m*(.45+.1*t+.03*f+.03*g)+(1-m)*.26,.55+.06*g,m*2+f*.2+t*.3,.6)                         #5 pavers
s=noise(3,8,2,50); add(.5+.012*s,.55+.05*f,s*2.2+noise(1.4,12,30)*.35,.8)                                                    #6 snow
r=noise(2,10,1,30); w=np.sin((X*10+r*.12)*2*np.pi*3); add(.48+.05*w+.03*f,.5+.04*w,w*.3+f*.15,.5)                            #7 wood
b=cv2.blur(noise(.2,11,30),(41,1),borderType=cv2.BORDER_REFLECT_101); add(.5+.12*b,.5+.2*b,b*.2,.3)                          #8 metal
add(.5+.004*f,np.full((N,N),.5),np.zeros((N,N),np.float32),.1)                                                              #9 smooth
wv=np.sin(X*2*np.pi*64)*np.sin(Y*2*np.pi*64); add(.5+.03*wv+.04*g,.8+.02*wv,wv*.6+g*1.2,.5)                                  #10 cloth
k=cracks(260,9,7); add(.36+.2*k+.03*g,.7-.1*k,np.sqrt(np.clip(k,0,1))*4+f*.2,.9)                                              #11 cobble / rubble
D=np.concatenate([np.stack([np.zeros((N,N)),r_,t_],-1) for t_,r_,_ in L]); D[...,0]=D[...,1]
cv2.imwrite('public/textures/detail.webp',(D*255).round().astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,82])
nn=np.concatenate([n for *_,n in L]); cv2.imwrite('public/textures/normal.webp',((nn[...,::-1]*.5+.5)*255).round().astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,76])
# height.webp: surface relief for brick, stone, pavers and cobble. White is the top of the surface
norm=lambda h:(lambda a,b:np.clip((h-a)/(b-a),0,1))(*np.percentile(h,[1,99])); cv2.imwrite('public/textures/height.webp',(np.concatenate([norm(HT[i]) for i in(2,3,5,11)])*255).round().astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,74])
# foliage atlas: broadleaf spray, palm frond, snowy pine bough, soft cloud
import cairocffi as cr
S=512; sf=cr.ImageSurface(cr.FORMAT_ARGB32,S*3,S); q=cr.Context(sf); R=np.random.RandomState(4)
def leaf(x,y,l,w,a,c):
    q.save(); q.translate(x,y); q.rotate(a); q.move_to(0,0); q.curve_to(l*.3,-w,l*.75,-w*.7,l,0); q.curve_to(l*.75,w*.7,l*.3,w,0,0); q.set_source_rgb(*c); q.fill(); q.set_source_rgba(1,1,.8,.18); q.set_line_width(1.2); q.move_to(0,0); q.line_to(l*.9,0); q.stroke(); q.restore()
for i in range(330):
    a=R.rand()*6.283; d=(R.rand()**.6)*175; k=.35+.55*R.rand(); leaf(256+np.cos(a)*d,256+np.sin(a)*d,48+R.rand()*24,11+R.rand()*5,a+R.randn()*.9,(.30*k+.1,.55*k+.08,.16*k+.04))
q.set_line_cap(cr.LINE_CAP_ROUND)
for i in range(74):
    u=i/73; x=S+22+u*470; h=196*np.sin(np.pi*min(1,u*.86+.12))**.7; k=.55+.35*R.rand()
    for sg in(-1,1): leaf(x,256,h*(1+.1*R.randn())+8,5.5,sg*(1.15-.75*u)+R.randn()*.05,(.30*k,.50*k,.20*k))
q.set_source_rgb(.42,.40,.2); q.set_line_width(6); q.move_to(S+6,256); q.line_to(S+490,256); q.stroke()
q.set_source_rgb(.2,.14,.1); q.set_line_width(7); q.move_to(2*S+8,256); q.line_to(2*S+470,256); q.stroke()
for i in range(60):
    u=i/59; x=2*S+20+u*460; ln=(1-u*.72)*170
    for sg in(-1,1):
        an=sg*(.95-.3*u); ex,ey=x+np.cos(an)*ln*.7,256+np.sin(an)*ln
        for j in range(24):
            t=j/23; px,py=x+(ex-x)*t,256+(ey-256)*t; k=.5+.4*R.rand()
            for o in(-.7,.7): q.set_source_rgb(.13*k,.30*k,.2*k); q.set_line_width(2.6); q.move_to(px,py); q.line_to(px+np.cos(an+o)*19,py+np.sin(an+o)*19); q.stroke()
        if i%2==0:
            q.set_source_rgba(.93,.95,1,.95); q.set_line_width(9*(1-u*.5)); q.move_to(x+(ex-x)*.25,256+(ey-256)*.25-3); q.line_to(x+(ex-x)*.85,256+(ey-256)*.85-3); q.stroke()
A=np.frombuffer(sf.get_data(),np.uint8).reshape(S,S*3,4).copy(); al=A[...,3:]/255.; rgb=np.where(al>0,A[...,:3]/np.maximum(al,1e-3),0)
bl=[cv2.GaussianBlur((rgb*al)[:,i*S:i*S+S].astype(np.float32),(0,0),14)/np.maximum(cv2.GaussianBlur(al[:,i*S:i*S+S].astype(np.float32),(0,0),14)[...,None],1e-3) for i in range(3)]; bg=np.concatenate(bl,1)
out=np.concatenate([np.clip(np.where(al>.5,rgb,bg),0,255),al*255],-1).astype(np.uint8); cv2.imwrite('public/textures/foliage.webp',out,[cv2.IMWRITE_WEBP_QUALITY,88])
c=np.zeros((N,N),np.float32)
for i in range(46): 
    a=R.rand()*6.283; d=R.rand()**.7*.26; x0,y0=.5+np.cos(a)*d*1.25,.55+np.sin(a)*d*.62; s0=.06+R.rand()*.09; c=np.maximum(c,np.clip(1.15-np.hypot(X-x0,Y-y0)/s0,0,1))
c=cv2.GaussianBlur(c,(0,0),7); c=np.clip(c*1.15+noise(2.2,21,3,90)*.13*sm(.02,.4,c)-.04,0,1); e=np.hypot((X-.5)*2,(Y-.5)*2); c*=1-sm(.75,.98,e)
sh=np.clip(.62+.38*(1-sm(.3,.8,Y))+noise(2.4,22,3,60)*.05,0,1); cv2.imwrite('public/textures/cloud.webp',np.dstack([sh*255]*3+[c*255]).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,85])
# half-size copies for phones
import os; os.makedirs('public/textures/small',exist_ok=True)
for n in('detail','normal','height','foliage','cloud'):
    i=cv2.imread(f'public/textures/{n}.webp',cv2.IMREAD_UNCHANGED); cv2.imwrite(f'public/textures/small/{n}.webp',cv2.resize(i,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA),[cv2.IMWRITE_WEBP_QUALITY,82])
