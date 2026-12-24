# 打包：每一帧拆成几张灰图并排放，存成很小的 webp；手机上再拼回去
import os
HERE=os.path.dirname(os.path.abspath(__file__)); os.makedirs(os.path.join(HERE,'out'),exist_ok=True)
import numpy as np, io, json, sys
from PIL import Image
from scipy.ndimage import zoom, gaussian_filter
O=os.path.join(HERE,'out',''); OUT=os.path.join(HERE,'../../ui/src/fx/art',''); M={}
def put(name,planes,q):   # planes：几张一样大的灰图（0…1），竖着接起来
    im=np.concatenate(planes,0); im=(np.clip(im,0,1)*255+.5).astype('uint8'); b=io.BytesIO(); Image.fromarray(im).convert('RGB').save(b,'WEBP',quality=q,method=6); open(OUT+name+'.webp','wb').write(b.getvalue()); print(name,im.shape,round(len(b.getvalue())/1024),'KB')
def size(F,h,w): return np.stack([np.clip(zoom(f,(h/f.shape[0],w/f.shape[1]),order=1 if h<f.shape[0] else 3),0,None) for f in F])
def border(h,w,k=.07):
    y,x=np.mgrid[0:h,0:w]; d=np.minimum(np.minimum((x+.5)/w,1-(x+.5)/w),np.minimum((y+.5)/h,1-(y+.5)/h)); return np.clip(d/k,0,1)**.8
def grid(F,cols):
    n,h,w=F.shape; rows=-(-n//cols); o=np.zeros((rows*h,cols*w)); 
    for i in range(n): o[i//cols*h:i//cols*h+h,i%cols*w:i%cols*w+w]=F[i]
    return o
def load(k):
    d=np.load(O+k+'.npz'); return [np.stack([f.T[::-1] for f in d[p]]).astype(float) for p in 'EAL']
def gas(k,idx,h,w,cols,q,emax,light=True,mask=None):
    E,A,L=load(k); E,A,L=[size(x[idx],h,w) for x in(E,A,L)]; m=border(h,w) if mask is None else mask
    E=(np.clip(E*m,0,emax)/emax)**.5; A=np.clip(A,0,1)*m; L=np.clip(L/np.maximum(np.clip(A/np.maximum(m,1e-3),.04,1),.04),0,1)*np.clip(A*6,0,1)  # 光除掉浓度再存，淡烟才不会有台阶
    put(k,[grid(E,cols),grid(A,cols)]+([grid(L,cols)] if light else []),q); M[k]=dict(n=len(idx),cols=cols,w=w,h=h,p=3 if light else 2,e=emax)
which=sys.argv[1:]
gas('boom',np.arange(0,36),176,176,6,62,3.2)
E,A,L=load('fire'); n=40;x=10;s=len(E)-n-x-2
def loop(F): F=F[s:s+n+x].copy(); 
def lp(F):
    G=F[s:s+n].copy()
    for i in range(x): t=(i+.5)/x; G[i]=F[s+n+i]*(1-t)+F[s+i]*t
    return G
h,w=216,100; y,xx=np.mgrid[0:h,0:w]; mk=np.clip((h-y)/(h*.07),0,1)*np.clip(y/(h*.12),0,1)*np.clip(np.minimum(xx+.5,w-xx-.5)/(w*.08),0,1); E,A=[size(lp(v),h,w)*mk for v in(E,A)]; E=(np.clip(E,0,3.2)/3.2)**.5
put('fire',[grid(E,8),grid(np.clip(A,0,1),8)],58); M['fire']=dict(n=n,cols=8,w=w,h=h,p=2,e=3.2)
# 一长条火：时间上首尾淡进淡出接成一圈，左右也接成一圈，横着能一直铺下去
def blaze(k='blaze',s=54,n=36,x=9,core=300,h=116,w=256):
    E,A,_=load(k)
    def r(F):
        G=F[s:s+n].copy()
        for i in range(x): t=(i+.5)/x; G[i]=F[s+n+i]*(1-t)+F[s+i]*t
        o=G.shape[2]-core; t=(np.arange(o)+.5)/o; t=t*t*(3-2*t); G[:,:,:o]=G[:,:,core:]*(1-t)+G[:,:,:o]*t; return G[:,:,:core]
    y=np.arange(h)[:,None]; mk=np.clip(y/(h*.12),0,1); E,A=[size(r(v),h,w)*mk for v in(E,A)]; E=(np.clip(E,0,3.2)/3.2)**.5; put(k,[grid(E,4),grid(np.clip(A,0,1),4)],60); M[k]=dict(n=n,cols=4,w=w,h=h,p=2,e=3.2)
blaze()
gas('muzzle',np.arange(0,len(np.load(O+'muzzle.npz')['E']))[:20],104,208,4,60,3.2,False)
def water(k,h,w,cols,q):
    H=np.load(O+k+'.npz')['H']; H=size(H,h,w)*border(h,w,.03) if k=='slam' else size(H,h,w); H=H[:,::-1] if k=='crown' else H; put(k,[grid((np.clip(H,0,1.3)/1.3)**.75,cols)],q); M[k]=dict(n=len(H),cols=cols,w=w,h=h,p=1)
water('slam',208,208,6,66); water('crown',168,210,6,66)
# 立体件：一张大图里排好，五层
names=['flesh','bones','rock0','rock1','rock2','rock3','ice0','ice1','ice2','ice3','leaf0','leaf1','leaf2','flower','feather']
P={k:np.load(O+'c_'+k+'.npz') for k in names}; order=sorted(names,key=lambda k:-P[k]['a'].shape[0]); W=1024;x=y=0;rh=0;pos={}
for k in order:
    hh,ww=P[k]['a'].shape
    if x+ww+4>W: x=0;y+=rh+4;rh=0
    pos[k]=(x+2,y+2,ww,hh);x+=ww+4;rh=max(rh,hh)
H=y+rh+4;H=(H+7)//8*8; T=np.zeros((5,H,W)); T[0]=T[1]=.5
from scipy.ndimage import distance_transform_edt
def bleed(v,a):   # 透明的地方借旁边的数，缩小时边上才干净
    i=distance_transform_edt(a<.25,return_distances=False,return_indices=True); return v[tuple(i)]
for k,(x,y,ww,hh) in pos.items():
    d=P[k];a=d['a']; th=d['th'] if k[:3]!='ice' else np.clip(d['th']/.7,0,1); L=[d['nx']*.5+.5,d['ny']*.5+.5,d['ao'],None,th if k[:3] in('lea','flo','fea','ice') else np.round(d['m'])/4]
    for p in range(5): T[p,y:y+hh,x:x+ww]=a if p==3 else bleed(L[p],a)
put('carve',list(T),84); M['carve']=dict(w=W,h=H,p=5,at={k:list(v) for k,v in pos.items()})
g=np.zeros((288,288+256+128+8)); g[:288,:288]=np.load(O+'m_frost.npz')['v']; g[:256,292:548]=np.load(O+'m_caust.npz')['v']; g[:256,552:680]=np.load(O+'m_bark.npz')['v']; put('grain',[g],72); M['grain']=dict(w=680,h=288,at=dict(frost=[0,0,288,288],caust=[292,0,256,256],bark=[552,0,128,256]))
open(OUT+'map.json','w').write(json.dumps(M,separators=(',',':'))); print(M['carve']['w'],H)
