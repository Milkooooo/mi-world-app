# 水花：成片甩出去的水膜，越飞越薄，破成一根根指头、一串串水珠。每帧压成一张“这儿的水有多厚”
import os
HERE=os.path.dirname(os.path.abspath(__file__)); os.makedirs(os.path.join(HERE,'out'),exist_ok=True)
import numpy as np, sys
from scipy.ndimage import gaussian_filter
F=np.float32;O=os.path.join(HERE,'out','');K=sys.argv[1];W=int(sys.argv[2]);NF=int(sys.argv[3]);rng=np.random.default_rng(int(sys.argv[4]) if len(sys.argv)>4 else 5);TAU=2*np.pi
def per(n,oct,p=.6):  # 绕一圈接得上的噪声
    c=[(k,rng.normal()*k**-p,rng.random()*TAU) for k in range(n,n*oct+1)]; s=sum(a*a for _,a,_ in c)**.5
    return lambda th:sum(a*np.sin(k*th+f) for k,a,f in c)/s*1.2
def dep(x,y,m,w,h):
    x=x-.5;y=y-.5;i=np.floor(x).astype(int);j=np.floor(y).astype(int);a=x-i;b=y-j;o=np.zeros(w*h)
    for di,dj,q in((0,0,(1-a)*(1-b)),(1,0,a*(1-b)),(0,1,(1-a)*b),(1,1,a*b)):
        ii=i+di;jj=j+dj;k=(ii>=0)&(ii<w)&(jj>=0)&(jj<h); o+=np.bincount(jj[k]*w+ii[k],(q*m)[k],w*h)
    return o.reshape(h,w)
def balls(o,x,y,r,k):
    h,w=o.shape
    for X,Y,R,Kk in zip(x,y,r,k):
        if R<.35 or Kk<=0: continue
        i0,i1=max(0,int(X-R-1)),min(w,int(X+R+2));j0,j1=max(0,int(Y-R-1)),min(h,int(Y+R+2))
        if i0>=i1 or j0>=j1: continue
        yy,xx=np.mgrid[j0:j1,i0:i1]; d=((xx+.5-X)**2+(yy+.5-Y)**2)/(R*R); o[j0:j1,i0:i1]=np.maximum(o[j0:j1,i0:i1],np.sqrt(np.clip(1-d,0,1))*np.minimum(1,R/3.2)*Kk)
FR=[]; N=900000
if K=='slam':
    H=W; th=rng.random(N)*TAU; s=rng.random(N)          # s=0 最先飞出去的边
    n1,n2,n3=per(3,4),per(14,3,.3),per(34,3,.2); fs=[(k,rng.random()*TAU) for k in(17,23,29)]
    vb=(1+.20*n1(th))*(1-.93*s**.85)*(1+.16*np.clip(n2(th),-1,2)*(1-s)**1.2+.07*n3(th)*(1-s)**2)
    lob=sum(np.sin(k*th+f)/k for k,f in fs); r0=.045+.05*rng.random(N)
    m=np.ones(N)*(.35+.65*(1-s)); ND=420; dt=rng.random(ND)*TAU; dv=(.75+.75*rng.random(ND)**1.6)*(1+.2*n1(dt))*(1+.2*np.clip(n2(dt),-1,2)); dr=(.0035+.013*rng.random(ND)**3.5)*W
    for f in range(NF):
        t=(f+.55)/NF; q=1-np.exp(-t*4.4); R=r0+.40*vb*q; pull=.9*q*(1-s)**1.5; T=th+lob*pull
        bead=.020*np.sin(R*TAU*15+3*n3(th))*q**2*(1-s)**1.5; R=R+bead
        x=(.5+np.cos(T)*R)*W; y=(.5+np.sin(T)*R+.05*t**2*(1-s*.5))*H
        o=dep(x,y,m,W,H)/N*W*W*.16
        o=gaussian_filter(o,W/300); o=np.clip((o-.035-.05*t)*2.7,0,None); o=o/(1+o*.75); rim=gaussian_filter(o,W/60); o=o*(.55+.9*np.clip(1-rim*1.1,0,1))*(1-max(0,(t-.62)/.38)**1.5)
        Rd=.05+.40*dv*(1-np.exp(-t*4.0)); balls(o,(.5+np.cos(dt)*Rd)*W,(.5+np.sin(dt)*Rd+.07*t*t)*H,dr*(1-.25*t),np.full(ND,(1-max(0,(t-.7)/.3)**2)*min(1,t*9)*.95)); FR.append(o)
else:
    H=int(W*.8); th=rng.random(N)*TAU; te=rng.random(N)**1.2*.42
    n1,n2,n3=per(2,4),per(11,3,.3),per(30,3,.2); fs=[(k,rng.random()*TAU) for k in(15,19,26)]; lob=sum(np.sin(k*th+f)/k for k,f in fs); a=1-te/.42
    vy=2.55*(1+.17*n1(th))*(1-.72*(te/.42)**.8)*(1+.20*np.clip(n2(th),-1,2)*a**1.3); vr=.62*(1+.15*n1(th+1.7))*(1-.45*te/.42); ND=420
    dt=rng.random(ND)*TAU; de=rng.random(ND)*.16; dy=(2.1+1.5*rng.random(ND)**1.3)*(1+.17*n1(dt))*(1+.2*np.clip(n2(dt),-1,2)); dvr=.4+.6*rng.random(ND); dr=(.0035+.012*rng.random(ND)**3.5)*W; G=4.6
    for f in range(NF):
        t=(f+.5)/NF*1.30; u=t-te; k=u>0; q=np.clip(u*1.6,0,1); r=.105+vr*(1-np.exp(-u*1.5))/1.5; z=vy*u-.5*G*u*u; T=th+lob*1.0*q*a**1.5
        z=z+.02*np.sin(z*TAU*13+3*n3(th))*q*a**1.5; k&=z>-.03; X=(.5+np.cos(T)*r*.92)*W; Y=(.05+z*.98+np.sin(T)*r*.16)*H
        o=dep(X[k],Y[k],(1-.55*te/.42)[k],W,H)/N*W*H*.15; o=gaussian_filter(o,W/300); o=np.clip((o-.03-.05*t)*2.6,0,None); o=o/(1+o*.6); rim=gaussian_filter(o,W/60); o=o*(.55+.9*np.clip(1-rim,0,1))*(1-max(0,(t-.95)/.35)**1.5)
        ud=np.clip(t-de,0,9); rd=.1+dvr*(1-np.exp(-ud*1.4))/1.4; zd=dy*ud-.5*G*ud*ud; ok=(ud>0)&(zd>0); balls(o,(.5+np.cos(dt)*rd*.92)*W,(.05+zd*.98+np.sin(dt)*rd*.16)*H,dr,ok*.95*(1-max(0,(t-1.05)/.25)**2)); FR.append(o)
    FR=[x for x in FR]
A=np.array(FR,F); print(K,A.shape,A.max(),np.percentile(A[A>.02],[50,90,99])); np.savez_compressed(O+K+'.npz',H=A)
