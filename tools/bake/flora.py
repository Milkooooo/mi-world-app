# 平面里的细活：叶子、花、羽毛、霜花、水底的光纹、树皮。存朝向、明暗、轮廓
import os
HERE=os.path.dirname(os.path.abspath(__file__)); os.makedirs(os.path.join(HERE,'out'),exist_ok=True)
import numpy as np, sys, time
from scipy.ndimage import gaussian_filter as G, distance_transform_edt as D
from numba import njit, prange
O=os.path.join(HERE,'out','');SS=3;rng=np.random.default_rng(11)
def save(n,h,al,ao,a,SSk=SS,amp=1.):   # h 高度（像素）
    gy,gx=np.gradient(h); gx=-gx*amp;gy=gy*amp; l=np.sqrt(1+gx*gx+gy*gy); q=lambda v:(v*a).reshape(a.shape[0]//SSk,SSk,a.shape[1]//SSk,SSk).mean((1,3)); A=a.reshape(a.shape[0]//SSk,SSk,a.shape[1]//SSk,SSk).mean((1,3)); w=np.maximum(A,1e-6)
    np.savez_compressed(O+'c_'+n+'.npz',a=A,nx=q(gx/l)/w,ny=q(gy/l)/w,nz=q(1/l)/w,ao=q(np.clip(ao,0,1))/w,th=q(np.clip(al,0,1))/w,m=A*0); print(n,A.shape,round(A.mean(),2))
def noise(h,w,c,s):
    r=np.random.default_rng(s).random((h//c+3,w//c+3)); y,x=np.mgrid[0:h,0:w]/c; i=y.astype(int);j=x.astype(int);f=y-i;g=x-j;f=f*f*(3-2*f);g=g*g*(3-2*g); return (r[i,j]*(1-g)+r[i,j+1]*g)*(1-f)+(r[i+1,j]*(1-g)+r[i+1,j+1]*g)*f
def leaf(n,W,H,kind):
    w,h=W*SS,H*SS; y,x=np.mgrid[0:h,0:w]; u=(x+.5)/w*2-1; v=1-(y+.5)/h; u=u*W/H*2.2     # v 0 叶柄 → 1 叶尖
    bend=.07*np.sin(v*3.0+kind); X=u-bend*(1-v)*1.2; q=np.clip((v-.12)/.86,0,1)
    if kind==0: wd=.80*np.sin(np.pi*q**.72)**.85*(1-q**6); ser=.018*np.abs(((q*17)%1)-.3)
    elif kind==1: wd=.50*np.sin(np.pi*q**.80)**.9*(1-q**8); ser=0*q
    else: wd=.86*np.sin(np.pi*np.minimum(1,q**.55*.98))**.8*(1-q**5)*(1+.10*np.cos(q*TAU*5.5)); ser=.012*np.abs(((q*26)%1)-.3)
    side=np.abs(X); a=(side<wd-ser)&(q>0)&(q<1); stem=(np.abs(X)<.014+.010*(1-v))&(v<.2)&(v>.01); 
    s=side/np.maximum(wd,1e-3); nv=7 if kind!=1 else 11; ph=q*nv-s*(1.25+.5*s)*1.0+(X>0)*.18; vein=np.abs((ph%1)-.5)*2   # 1 = 正在侧脉上
    rib=np.exp(-(X/.012)**2); vn=np.exp(-((1-vein)/.13)**2)*(1-s**3); fine=noise(h,w,9,kind+3); cells=np.abs(noise(h,w,15,kind+9)-.5)*2
    hgt=(np.sqrt(np.clip(1-s**2*.55,0,1))*.05+(1-vein)**.7*.022*(1-s)+.06*s*s*np.sin(q*9+X*4))*h*.55-vn*2.2-rib*3.5+fine*.8
    alb=.50+.22*(1-vein)-.18*s+.12*(fine-.5)+.42*vn*.6+.55*rib-.10*cells; A=(a|stem).astype(float); alb=np.where(stem&~a,.62,alb); save(n,G(hgt,1.6),alb,1-.22*vn-.15*rib,A,amp=.42)
TAU=2*np.pi
def flower(n,W):
    w=W*SS; y,x=np.mgrid[0:w,0:w]; X=(x+.5)/w*2-1;Y=1-(y+.5)/w*2; H=np.zeros((w,w));AL=H.copy();AO=np.ones((w,w));A=H.copy(); z0=0
    for ring,(np_,R,wd,off,lift) in enumerate([(6,.97,.36,.1,0.),(6,.76,.31,.62,.10),(5,.52,.25,.2,.2)]):
        for i in range(np_):
            a=TAU*i/np_+off+.09*np.sin(i*5.); c,s_=np.cos(a),np.sin(a); U=X*c+Y*s_;V=-X*s_+Y*c; q=U/(R*(1+.05*np.sin(i*7.))); ww=wd*np.sin(np.pi*np.clip(q,0,1)**1.25*.93+.05)**.75; ww=ww*(1-np.exp(-((V)/.05)**2)*np.clip((q-.88)/.12,0,1)*.9); m=(q>0)&(q<1)&(np.abs(V)<ww); t=V/np.maximum(ww,1e-3)
            hh=lift+.16*np.clip(q,0,1)**.8*(1+.2*ring)+.10*t*t+.012*np.sin(t*24)*(1-np.abs(t))+.10*np.clip(q-.8,0,1); al=.92-.34*(1-np.clip(q,0,1))**1.5-.05*(np.sin(t*24)>.6); d=D(~m)/w; sh=np.exp(-(d/.03)**2)*(~m); AO=np.where(m,np.clip(.45+q*1.1,0,1),AO*(1-.45*sh)); H=np.where(m,hh,H);AL=np.where(m,al,AL);A=np.maximum(A,m)
    r=np.hypot(X,Y); m=r<.13; H=np.where(m,.42+np.sqrt(np.clip(.13**2-r**2,0,1))*1.6+.02*noise(w,w,7,3),H);AL=np.where(m,.02,AL);AO=np.where(m,.8,AO)
    for i in range(26):
        a=i*2.4;rr=.10+.13*((i*.618)%1); e=np.hypot(X-np.cos(a)*rr,Y-np.sin(a)*rr); m=e<.026; H=np.where(m,.60+np.sqrt(np.clip(.026**2-e*e,0,1))*2,H);AL=np.where(m,.06,AL);AO=np.where(m,1,AO)
    save(n,G(H*w*.5,1.2),AL,AO,A)
def feather(n,W,H):
    w,h=W*SS,H*SS; y,x=np.mgrid[0:h,0:w]; u=((x+.5)/w*2-1)*W/H*2; v=1-(y+.5)/h; X=u-.16*np.sin(v*2.2)+.10; q=np.clip((v-.16)/.83,0,1); side=np.where(X>0,1.,-1.); wd=np.where(X>0,.36,.235)*np.sin(np.pi*q**.62)**.6*(1-q**7); s=np.abs(X)/np.maximum(wd,1e-3)
    ph=q*70-np.abs(X)*52-3*s*s; cut=np.zeros_like(q)
    for k,(c,sd) in enumerate([(.34,1),(.55,-1),(.71,1),(.22,-1),(.86,-1)]): z=q-np.abs(X)*.55-c+.10; cut=np.maximum(cut,(np.abs(z)<.010*s*s)*(side==sd))
    fluff=np.clip((.20-q)/.2,0,1); edge=.03*noise(h,w,6,2)+.14*fluff*noise(h,w,8,5); a=(s<1-edge*3)&(q>0)&(cut<.5); a=a&~((fluff>.2)&(np.sin(ph*.5)>.55)); shaft=np.abs(X)<(.0125*(1-v)+.0035); A=(a|(shaft&(v>.015)&(v<.97))).astype(float); barb=np.sin(ph*TAU/2.2)
    hgt=(np.sqrt(np.clip(1-s*s*.8,0,1))*.03)*h+barb*.55+np.where(shaft,5,0.); al=.80+.10*barb-.22*s*(side<0)-.25*np.exp(-((q-.78)/.10)**2)*.0+.15*shaft; save(n,G(hgt,1.4),al,.8+.2*np.sqrt(np.clip(1-s,0,1)),A,amp=.4)
@njit(cache=True,parallel=True)
def reiter(s,rec,al,be,ga,steps):
    n=s.shape[0];T=np.full((n,n),1e9)
    for t in range(steps):
        R=np.zeros((n,n),np.bool_)
        for i in prange(1,n-1):
            for j in range(1,n-1): R[i,j]=s[i,j]>=1 or s[i-1,j]>=1 or s[i+1,j]>=1 or s[i,j-1]>=1 or s[i,j+1]>=1 or s[i-1,j+1]>=1 or s[i+1,j-1]>=1
        u=np.where(R,0.,s);o=s.copy()
        for i in prange(1,n-1):
            for j in range(1,n-1):
                q=(u[i-1,j]+u[i+1,j]+u[i,j-1]+u[i,j+1]+u[i-1,j+1]+u[i+1,j-1])/6.; o[i,j]=(s[i,j]+ga if R[i,j] else 0.)+u[i,j]+al*.5*(q-u[i,j])
                if o[i,j]>=1 and T[i,j]>1e8: T[i,j]=t
        s[:]=o; s[0]=be;s[-1]=be;s[:,0]=be;s[:,-1]=be
        if T[n//2,int(n*.965)]<1e8 or T[int(n*.965),n//2]<1e8: break
    return T
def frost(n,N,W):
    s=np.full((N,N),.42); r=np.random.default_rng(4); s+=.10*(noise(N,N,34,8)-.5); s[N//2,N//2]=1; T=reiter(s,0,1.,.42,.0012,9000); m=T[T<1e8].max(); y,x=np.mgrid[0:W*2,0:W*2]; X=((x+.5)/W-1);Y=((y+.5)/W-1); j=(X-Y/np.sqrt(3));i=Y*2/np.sqrt(3); jj=np.clip((j*.93+1)*N/2,0,N-1);ii=np.clip((i*.93+1)*N/2,0,N-1); t=T[ii.astype(int),jj.astype(int)]; out=np.where(t<1e8,1-t/m*.92,0); out[np.hypot(X,Y)>1]=0; out=out.reshape(W,2,W,2).mean((1,3)); np.savez_compressed(O+'m_'+n+'.npz',v=out); print(n,out.shape,round((out>.05).mean(),2),m)
def caust(n,W):
    P=1600; y,x=np.mgrid[0:P,0:P]/P; h=np.zeros((P,P)); r=np.random.default_rng(6)
    for _ in range(46):
        a,b=r.integers(-7,8,2); k=np.hypot(a,b)
        if 1.5<k<7.5: h+=np.sin(TAU*(a*x+b*y)+r.random()*TAU)/k**1.5
    h/=h.std(); gx=(np.roll(h,-1,1)-np.roll(h,1,1))*P/2;gy=(np.roll(h,-1,0)-np.roll(h,1,0))*P/2; f=.0034; X=((x+gx*f)%1*W);Y=((y+gy*f)%1*W); o=np.zeros(W*W);i=np.floor(X).astype(int);j=np.floor(Y).astype(int);a=X-i;b=Y-j
    for di,dj,q in((0,0,(1-a)*(1-b)),(1,0,a*(1-b)),(0,1,(1-a)*b),(1,1,a*b)): o+=np.bincount((((j+dj)%W)*W+(i+di)%W).ravel(),q.ravel(),W*W)
    o=o.reshape(W,W);o/=o.mean(); np.savez_compressed(O+'m_'+n+'.npz',v=np.clip((o/6)**.6,0,1)); print(n,o.max(),np.percentile(o,[5,50,95]))
def bark(n,W,H):
    w,h=W*2,H*2; y,x=np.mgrid[0:h,0:w]; X=x/w;Y=y/h; r=np.random.default_rng(9); wr=sum(np.sin(TAU*(a*X+b*Y)+r.random()*TAU)*.05/(1+abs(b)) for a in range(-1,2) for b in range(1,4)); f=np.zeros((h,w))
    for k,am in((6,1.),(11,.6),(19,.4)): f+=am*np.abs(np.sin(np.pi*k*(X+wr)+1.2*np.sin(TAU*(2*Y+k*.3))+.8*np.sin(TAU*(5*Y+X))))**.6
    g=sum(np.sin(TAU*(a*X+b*Y)+r.random()*TAU) for a,b in r.integers(-24,25,(40,2)))/9; f=f+.22*g; f=(f-f.min())/(f.max()-f.min()); f=f.reshape(H,2,W,2).mean((1,3)); np.savez_compressed(O+'m_'+n+'.npz',v=f); print(n,f.shape)
t=time.time()
leaf('leaf0',104,152,0);leaf('leaf1',72,152,1);leaf('leaf2',112,152,2);flower('flower',176);feather('feather',104,240);frost('frost',420,288);caust('caust',256);bark('bark',128,256);print(round(time.time()-t,1))
