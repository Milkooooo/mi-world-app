# 三维燃气模拟：爆炸 / 火焰。跑出来每一帧投影成三张灰度：热、不透明度、受光
import os
HERE=os.path.dirname(os.path.abspath(__file__)); os.makedirs(os.path.join(HERE,'out'),exist_ok=True)
import numpy as np, sys, time
from numba import njit, prange
from scipy.fft import dctn, idctn
from PIL import Image
K=sys.argv[1]; Q=float(sys.argv[2]) if len(sys.argv)>2 else 1.0
OUT=os.path.join(HERE,'out','')
F=np.float32
if K=='boom': nx=ny=nz=int(144*Q)//8*8; STEPS=108; EVERY=3
elif K=='fire': nx=nz=int(96*Q)//8*8; ny=int(208*Q)//8*8; STEPS=300; EVERY=2
elif K=='blaze': nx=int(352*Q)//8*8; ny=int(136*Q)//8*8; nz=int(40*Q)//8*8; STEPS=200; EVERY=2   # 一长条火，左右多算一截，打包时接成一圈
elif K=='dust': nx=int(224*Q)//8*8; nz=int(112*Q)//8*8; ny=int(112*Q)//8*8; STEPS=120; EVERY=3
elif K=='muzzle': nx=int(224*Q)//8*8; ny=nz=int(112*Q)//8*8; STEPS=48; EVERY=2
H=1.0/ (nx if K!='fire' else ny/2)
@njit(parallel=True,fastmath=True,cache=True)
def samp(f,X,Y,Z,o):
    a,b,c=f.shape
    for i in prange(a):
        for j in range(b):
            for k in range(c):
                x=min(max(X[i,j,k],0.),a-1.001); y=min(max(Y[i,j,k],0.),b-1.001); z=min(max(Z[i,j,k],0.),c-1.001)
                i0=int(x);j0=int(y);k0=int(z);u=x-i0;v=y-j0;w=z-k0
                o[i,j,k]=((f[i0,j0,k0]*(1-w)+f[i0,j0,k0+1]*w)*(1-v)+(f[i0,j0+1,k0]*(1-w)+f[i0,j0+1,k0+1]*w)*v)*(1-u)+((f[i0+1,j0,k0]*(1-w)+f[i0+1,j0,k0+1]*w)*(1-v)+(f[i0+1,j0+1,k0]*(1-w)+f[i0+1,j0+1,k0+1]*w)*v)*u
@njit(parallel=True,fastmath=True,cache=True)
def back(u,v,w,dt,X,Y,Z):
    a,b,c=u.shape
    for i in prange(a):
        for j in range(b):
            for k in range(c):
                # 中点法
                x=i-.5*dt*u[i,j,k];y=j-.5*dt*v[i,j,k];z=k-.5*dt*w[i,j,k]
                i0=min(max(int(x+.5),0),a-1);j0=min(max(int(y+.5),0),b-1);k0=min(max(int(z+.5),0),c-1)
                X[i,j,k]=i-dt*u[i0,j0,k0];Y[i,j,k]=j-dt*v[i0,j0,k0];Z[i,j,k]=k-dt*w[i0,j0,k0]
@njit(parallel=True,fastmath=True,cache=True)
def mac(f,g,h,X,Y,Z,o):
    # g: 往前一步 h: 再退回来
    a,b,c=f.shape
    for i in prange(a):
        for j in range(b):
            for k in range(c):
                r=g[i,j,k]+.5*(f[i,j,k]-h[i,j,k])
                i0=int(min(max(X[i,j,k],0.),a-1.001));j0=int(min(max(Y[i,j,k],0.),b-1.001));k0=int(min(max(Z[i,j,k],0.),c-1.001))
                lo=1e9;hi=-1e9
                for p in range(2):
                    for q in range(2):
                        for s in range(2):
                            t=f[i0+p,j0+q,k0+s];lo=min(lo,t);hi=max(hi,t)
                o[i,j,k]=min(max(r,lo),hi)
@njit(parallel=True,fastmath=True,cache=True)
def div(u,v,w,o):
    a,b,c=u.shape
    for i in prange(a):
        for j in range(b):
            for k in range(c):
                o[i,j,k]=.5*((u[min(i+1,a-1),j,k]-u[max(i-1,0),j,k])+(v[i,min(j+1,b-1),k]-v[i,max(j-1,0),k])+(w[i,j,min(k+1,c-1)]-w[i,j,max(k-1,0)]))
@njit(parallel=True,fastmath=True,cache=True)
def grad(u,v,w,p):
    a,b,c=u.shape
    for i in prange(a):
        for j in range(b):
            for k in range(c):
                u[i,j,k]-=.5*(p[min(i+1,a-1),j,k]-p[max(i-1,0),j,k]);v[i,j,k]-=.5*(p[i,min(j+1,b-1),k]-p[i,max(j-1,0),k]);w[i,j,k]-=.5*(p[i,j,min(k+1,c-1)]-p[i,j,max(k-1,0)])
@njit(parallel=True,fastmath=True,cache=True)
def curl(u,v,w,cx,cy,cz,m):
    a,b,c=u.shape
    for i in prange(1,a-1):
        for j in range(1,b-1):
            for k in range(1,c-1):
                x=.5*((w[i,j+1,k]-w[i,j-1,k])-(v[i,j,k+1]-v[i,j,k-1]));y=.5*((u[i,j,k+1]-u[i,j,k-1])-(w[i+1,j,k]-w[i-1,j,k]));z=.5*((v[i+1,j,k]-v[i-1,j,k])-(u[i,j+1,k]-u[i,j-1,k]))
                cx[i,j,k]=x;cy[i,j,k]=y;cz[i,j,k]=z;m[i,j,k]=(x*x+y*y+z*z)**.5
@njit(parallel=True,fastmath=True,cache=True)
def conf(u,v,w,cx,cy,cz,m,D,e):
    a,b,c=u.shape
    for i in prange(1,a-1):
        for j in range(1,b-1):
            for k in range(1,c-1):
                x=m[i+1,j,k]-m[i-1,j,k];y=m[i,j+1,k]-m[i,j-1,k];z=m[i,j,k+1]-m[i,j,k-1];l=1/((x*x+y*y+z*z)**.5+1e-5);x*=l;y*=l;z*=l
                q=e*min(1.,D[i,j,k]*3.)
                u[i,j,k]+=q*(y*cz[i,j,k]-z*cy[i,j,k]);v[i,j,k]+=q*(z*cx[i,j,k]-x*cz[i,j,k]);w[i,j,k]+=q*(x*cy[i,j,k]-y*cx[i,j,k])
@njit(parallel=True,fastmath=True,cache=True)
def visc(f,o,q):
    a,b,c=f.shape
    for i in prange(a):
        for j in range(b):
            for k in range(c):
                x=f[i,j,k]; o[i,j,k]=x+q*(f[min(i+1,a-1),j,k]+f[max(i-1,0),j,k]+f[i,min(j+1,b-1),k]+f[i,max(j-1,0),k]+f[i,j,min(k+1,c-1)]+f[i,j,max(k-1,0)]-6*x)
_ev=None
def project(u,v,w,src):
    global _ev
    d=np.empty_like(u); div(u,v,w,d); d-=src
    if _ev is None:
        e=[2*np.cos(np.pi*np.arange(n)/n)-2 for n in u.shape]
        _ev=(e[0][:,None,None]+e[1][None,:,None]+e[2][None,None,:]).astype(F); _ev[0,0,0]=1
    q=dctn(d,type=2,workers=4,overwrite_x=True); q/=_ev; q[0,0,0]=0; p=idctn(q,type=2,workers=4,overwrite_x=True).astype(F)
    grad(u,v,w,p); return p
rng=np.random.default_rng(7)
@njit(parallel=True,fastmath=True,cache=True)
def up3(g,o,sx,sy,sz):
    a,b,c=o.shape
    for i in prange(a):
        x=i*sx;i0=int(x);u=x-i0;u=u*u*(3-2*u)
        for j in range(b):
            y=j*sy;j0=int(y);v=y-j0;v=v*v*(3-2*v)
            for k in range(c):
                z=k*sz;k0=int(z);w=z-k0;w=w*w*(3-2*w)
                o[i,j,k]=((g[i0,j0,k0]*(1-w)+g[i0,j0,k0+1]*w)*(1-v)+(g[i0,j0+1,k0]*(1-w)+g[i0,j0+1,k0+1]*w)*v)*(1-u)+((g[i0+1,j0,k0]*(1-w)+g[i0+1,j0,k0+1]*w)*(1-v)+(g[i0+1,j0+1,k0]*(1-w)+g[i0+1,j0+1,k0+1]*w)*v)*u
def noise3(sh,cells,seed):
    r=np.random.default_rng(seed); g=r.random([c+3 for c in cells]).astype(F); o=np.empty(sh,F); up3(g,o,cells[0]/sh[0],cells[1]/sh[1],cells[2]/sh[2]); return o
sh=(nx,ny,nz); u=np.zeros(sh,F);v=u.copy();w=u.copy();T=u.copy();S_=u.copy();Fu=u.copy()
I,J,Kk=np.meshgrid(np.arange(nx,dtype=F),np.arange(ny,dtype=F),np.arange(nz,dtype=F),indexing='ij')
X,Y,Z=(np.empty(sh,F) for _ in range(3)); X2,Y2,Z2=(np.empty(sh,F) for _ in range(3)); t1,t2,cx,cy,cz,m=(np.zeros(sh,F) for _ in range(6))
def adv(L,dt,mc=True):
    back(u,v,w,dt,X,Y,Z)
    if mc: back(u,v,w,-dt,X2,Y2,Z2)
    R=[]
    for f,hq in L:
        o=np.empty(sh,F); samp(f,X,Y,Z,t1)
        if hq and mc: samp(t1,X2,Y2,Z2,t2); mac(f,t1,t2,X,Y,Z,o)
        else: o[:]=t1
        R.append(o)
    return R
@njit(parallel=True,fastmath=True,cache=True)
def render(T,S,ks,kh,hot0,E,A,L,lx,ly,lz,lk):
    # 沿 z 从前往后走；光从 (lx,ly,lz) 来，粗略走一小段算遮挡
    a,b,c=T.shape
    for i in prange(a):
        for j in range(b):
            tr=1.;e=0.;li=0.
            for k in range(c-1,-1,-1):
                s=S[i,j,k];t=T[i,j,k]
                h=max(0.,t-hot0)/(1-hot0);sg=s*ks+h*kh*.35
                if sg<1e-4 and h<1e-4: continue
                dt=np.exp(-sg);
                if s*ks>1e-3:
                    q=0.;x=float(i);y=float(j);z=float(k);st=2.
                    for n in range(14):
                        x+=lx*st;y+=ly*st;z+=lz*st;st*=1.18
                        ii=int(x);jj=int(y);kk=int(z)
                        if ii<0 or jj<0 or kk<0 or ii>=a or jj>=b or kk>=c: break
                        q+=S[ii,jj,kk]*st
                    li+=tr*(1-np.exp(-s*ks))*np.exp(-q*ks*lk)
                e+=tr*h*h*kh*(1-np.exp(-sg))/(sg+1e-5)*1.0
                tr*=dt
                if tr<.004: break
            E[i,j]=e;A[i,j]=1-tr;L[i,j]=li
frames=[]; t0=time.time()
c0=np.array([nx,ny*(.92 if K=='boom' else 1),nz])/2
if K=='boom':
    N1=noise3(sh,(5,5,5),1);N2=noise3(sh,(11,11,11),2);N3=noise3(sh,(24,24,24),3)
    r=np.sqrt((I-c0[0])**2+(J-c0[1])**2+(Kk-c0[2])**2)/nx
    rr=.078*(1+2.4*(N1-.5)+1.6*(N2-.5)+.8*(N3-.5)); Fu[:]=np.clip((rr-r)/.012,0,1)*(.55+.9*N2); T[:]=np.minimum(Fu,1)*1.0; RV=noise3(sh,(9,9,9),5)
if K=='dust':
    pass
dt=1.0; VI={'boom':.075,'fire':.05,'dust':.07,'muzzle':.05,'blaze':.05}[K]
for n in range(STEPS):
    src=np.zeros(sh,F)
    if K=='boom':
        a=n/STEPS; burn=np.minimum(Fu,(.02+.16*RV*RV+.05*(n<4))*(T>.15)); Fu-=burn; T+=burn*2.8; S_+=burn*1.5; src+=burn*3.7
        np.minimum(T,1.6,out=T)
        v+=T*.014*Q; k=.970 if n>10 else .992
        T*=k; T-=.0022; np.maximum(T,0,out=T); S_*=1-.075*max(0,(n-46)/62)**1.4; S_-=.010*max(0,(n-50)/58); np.maximum(S_,0,out=S_)
        conf_e=.22
        damp=.95 if n<26 else .98
    elif K=='fire':
        R=np.sqrt((I-c0[0])**2+(Kk-c0[2])**2)/nx; ph=n*.13
        an=np.arctan2(Kk[:,0,:]-c0[2],I[:,0,:]-c0[0]); wob=1+.35*np.sin(3*an+ph*2.1)*np.sin(ph)+.3*np.sin(5*an-ph*3.3)+.25*np.sin(2*an+ph*1.3)
        rad=.17*(.8+.2*wob); sl=np.clip((rad-R[:,0,:])/.03,0,1)
        y0=int(ny*.05); y1=int(ny*.09); Fu[:,y0:y1,:]=np.maximum(Fu[:,y0:y1,:],sl[:,None,:]); T[:,y0:y1,:]=np.maximum(T[:,y0:y1,:],sl[:,None,:]*.7); v[:,y0:y1,:]+=(sl[:,None,:])*(.9*Q-v[:,y0:y1,:])*.6
        if n%3==0: u[:,:ny//3,:]+= (rng.random()-.5)*.22*Q; w[:,:ny//3,:]+=(rng.random()-.5)*.22*Q
        burn=np.minimum(Fu,(.012+.034*T)*(T>.12)); Fu-=burn; T+=burn*3.4; S_+=burn*.5; src+=burn*.9*Q
        np.minimum(T,1.5,out=T); v+=T*.11*Q
        T*=.972; T-=.0045; np.maximum(T,0,out=T); S_*=.955; conf_e=.20; damp=.992
        edge=np.clip((J[0,:,0]/ny-.86)/.14,0,1); T*=1-.2*edge[None,:,None]; S_*=1-.2*edge[None,:,None]
    elif K=='blaze':
        if n==0: G1=np.random.default_rng(3).random((nx//14+3,STEPS//9+3)); G2=np.random.default_rng(4).random((nx//40+3,STEPS//22+3))
        def g2(G,cx_,ct):
            x=np.arange(nx)/cx_; i=x.astype(int); f=x-i; f=f*f*(3-2*f); q=n/ct; j=int(q); g=q-j; g=g*g*(3-2*g); return (G[i,j]*(1-f)+G[i+1,j]*f)*(1-g)+(G[i,j+1]*(1-f)+G[i+1,j+1]*f)*g
        a1=g2(G1,14,9); a2=g2(G2,40,22); amp=np.clip((a1*.6+a2*.6-.34)*2.6,0,1).astype(F); wz=np.clip((.17+.13*a1[:,None]-np.abs(Kk[0,0,:][None,:]/nz-.5))/.06,0,1).astype(F)
        sl=(amp[:,None]*wz); y0=int(ny*.03); y1=int(ny*.085); Fu[:,y0:y1,:]=np.maximum(Fu[:,y0:y1,:],sl[:,None,:]); T[:,y0:y1,:]=np.maximum(T[:,y0:y1,:],sl[:,None,:]*.8); v[:,y0:y1,:]+=(sl[:,None,:])*(.75*Q-v[:,y0:y1,:])*.6
        if n%3==0:
            for ce in (6,13): g_=noise3((nx,ny,nz),(ce*2,ce,3),500+n+ce)-.5; u+=g_*.55*Q*np.clip(1-J/ny*.6,0,1); h_=noise3((nx,ny,nz),(ce*2,ce,3),700+n+ce)-.5; w+=h_*.35*Q
        burn=np.minimum(Fu,(.016+.040*T)*(T>.12)); Fu-=burn; T+=burn*3.4; S_+=burn*.4; src+=burn*.9*Q
        np.minimum(T,1.5,out=T); v+=T*.085*Q
        T*=.962; T-=.0065; np.maximum(T,0,out=T); S_*=.95; conf_e=.24; damp=.988
        edge=np.clip((J[0,:,0]/ny-.80)/.20,0,1); T*=1-.25*edge[None,:,None]; S_*=1-.25*edge[None,:,None]
    elif K=='dust':
        R=np.sqrt((I-c0[0])**2+((Kk-c0[2])*1.35)**2)/nx
        if n==0: N1=noise3(sh,(22,11,11),1); N2=noise3(sh,(44,22,22),2)
        if n<16:
            ex=(1-n/16); s=np.exp(-((R-.035-.012*n)/.026)**2)*np.exp(-(J/ny/.07)**2)*np.clip(N1*1.6-.45,0,1)*(.4+N2); S_+=s*.42*ex
            dx=(I-c0[0])/(R*nx+1);dz=(Kk-c0[2])/(R*nx+1); g=np.exp(-((R-.04-.012*n)/.07)**2)*np.exp(-(J/ny/.12)**2)*ex
            u+=dx*g*2.6*Q*(.6+.9*N1);w+=dz*g*2.2*Q;v+=g*1.5*Q*np.clip(N1*2-.4,0,2)
        T[:]=0; v-=S_*.004*Q; S_*=1-.05*max(0,(n-40)/80)-.004; S_-=.004*max(0,(n-50)/70); np.maximum(S_,0,out=S_); conf_e=.24; damp=.965
    elif K=='muzzle':
        if n==0:
            N1=noise3(sh,(9,9,9),1); N2=noise3(sh,(20,20,20),2); X0=nx*.06; nn=nx
            def spike(dx,dy,dz,L,r):
                l=(dx*dx+dy*dy+dz*dz)**.5; dx/=l;dy/=l;dz/=l; px=I-X0;py=J-c0[1];pz=Kk-c0[2]; t=(px*dx+py*dy+pz*dz)/nn; d=np.sqrt(np.maximum(0,px*px+py*py+pz*pz-(t*nn)**2))/nn
                q=np.clip(t/L,0,1); R=r*(q*3+.35)*(1-q)**1.15*(.55+.9*N1); m=np.clip((R-d)/.01,0,1)*(t>0); return m,dx,dy,dz,q
            for a_ in [(1,0,0,.52,.052),(1,.42,.1,.20,.030),(1,-.46,-.15,.22,.030),(1,.1,.5,.2,.028),(1,-.1,-.5,.2,.028),(.35,1,.1,.10,.022),(.35,-1,0,.10,.022)]:
                m_,dx,dy,dz,q=spike(*a_); Fu[:]=np.maximum(Fu,m_*(.6+.8*N2)); g=m_*(1.2+5.5*q)*Q; u+=dx*g;v+=dy*g;w+=dz*g
            T[:]=np.minimum(Fu,1)
        burn=np.minimum(Fu,(.06+.12*N1)*(T>.1)); Fu-=burn; T+=burn*2.4; S_+=burn*.55; src+=burn*1.5; np.minimum(T,1.6,out=T); v+=T*.03*Q
        T*=.935; T-=.006; np.maximum(T,0,out=T); S_*=.97; conf_e=.2; damp=.985
    for f in (u,v,w): visc(f,t1,VI); f[:]=t1
    curl(u,v,w,cx,cy,cz,m); visc(m,t1,.12); visc(t1,m,.12); D=np.minimum(T+S_,1); conf(u,v,w,cx,cy,cz,m,D,conf_e)
    if K in('boom','dust','muzzle') and n%2==0 and n<60:
        for ce,am in ((5,1.9),(11,.9)):
            C=tuple(max(3,int(s/sh[0]*ce)) for s in sh); g=noise3(sh,C,100+n+ce)-.5;h=noise3(sh,C,200+n+ce)-.5;l=noise3(sh,C,300+n+ce)-.5; A_=am*Q*(1 if n<40 else .45)*{'boom':1,'dust':.5,'muzzle':.8}[K]; ds=D.sum()+1e-6; g-=(g*D).sum()/ds; h-=(h*D).sum()/ds; l-=(l*D).sum()/ds; u+=g*D*A_; v+=h*D*A_; w+=l*D*A_
    u*=damp;v*=damp;w*=damp
    project(u,v,w,src)
    u2,v2,w2,T,S_,Fu=adv([(u,1),(v,1),(w,1),(T,1),(S_,1),(Fu,1)],dt); u,v,w=u2,v2,w2
    if n%EVERY==EVERY-1:
        E=np.zeros((nx,ny),F);A=E.copy();L=E.copy()
        ks={'boom':.16,'fire':.05,'dust':.15,'muzzle':.10,'blaze':.06}[K]/Q; kh={'boom':.12,'fire':.11,'dust':0,'muzzle':.10,'blaze':.16}[K]/Q
        render(T,S_,ks,kh,.10,E,A,L,-.42,.80,.42,1.0); frames.append((E,A,L))
        if n%12==11 or n<4: print(n,round(time.time()-t0),'T',float(T.max()),'S',float(S_.max()),'v',float(np.abs(v).max()),'E',float(E.max()),'A',float(A.max()),flush=True)
np.savez_compressed(OUT+K+'.npz',E=np.array([f[0] for f in frames]),A=np.array([f[1] for f in frames]),L=np.array([f[2] for f in frames]))
print('done',len(frames),round(time.time()-t0))
