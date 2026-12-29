"""Draws the soft cloud used in the sky (cloud.webp, original). python3 tools/make_textures.py
The surfaces come from make_surfaces.py and the leaves from make_foliage.py."""
import os, numpy as np, cv2
N=512; Y,X=np.mgrid[0:N,0:N].astype(np.float32)/N; R=np.random.RandomState(4)
def noise(b,seed=0,lo=1,hi=256):
    r=np.random.RandomState(seed); f=np.fft.fft2(r.randn(N,N)); k=np.hypot(*np.meshgrid(np.fft.fftfreq(N)*N,np.fft.fftfreq(N)*N)); k[0,0]=1
    f*=k**(-b/2.)*(k>=lo)*(k<=hi); a=np.real(np.fft.ifft2(f)); return ((a-a.mean())/a.std()).astype(np.float32)
sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
c=np.zeros((N,N),np.float32)
for i in range(46):
    a=R.rand()*6.283; d=R.rand()**.7*.26; x0,y0=.5+np.cos(a)*d*1.25,.55+np.sin(a)*d*.62; s0=.06+R.rand()*.09; c=np.maximum(c,np.clip(1.15-np.hypot(X-x0,Y-y0)/s0,0,1))
c=cv2.GaussianBlur(c,(0,0),7); c=np.clip(c*1.15+noise(2.2,21,3,90)*.13*sm(.02,.4,c)-.04,0,1); e=np.hypot((X-.5)*2,(Y-.5)*2); c*=1-sm(.75,.98,e)
sh=np.clip(.62+.38*(1-sm(.3,.8,Y))+noise(2.4,22,3,60)*.05,0,1); out=np.dstack([sh*255]*3+[c*255]).astype(np.uint8)
os.makedirs('public/textures/small',exist_ok=True); cv2.imwrite('public/textures/cloud.webp',out,[cv2.IMWRITE_WEBP_QUALITY,85]); cv2.imwrite('public/textures/small/cloud.webp',cv2.resize(out,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA),[cv2.IMWRITE_WEBP_QUALITY,82])
