# 水和兵器要用的四张：两份真实环境的光（拿来反射、折射）、一块能无缝平铺的波纹（按真海浪的能量分布，用傅里叶变换合成）。
# shop 是给金属用的影棚：还是那间棚，地板和白布压暗，灯留着。原来那间一片白，金属照出来全是平的。
# 环境光来自 Poly Haven（CC0，随便用）：studio_small_03（摄影棚）、blouberg_sunrise_2（多云的海边）。
# 用法：python water.py 放 .hdr 的文件夹
import io,json,os,re,sys
import numpy as np
from PIL import Image
HERE=os.path.dirname(os.path.abspath(__file__)); OUT=os.path.join(HERE,'../../ui/src/fx/art',''); IN=sys.argv[1]
def load(p):   # .hdr：每个点三个颜色加一个公用的指数，一行一行压着存
    b=open(p,'rb').read(); i=b.index(b'\n\n')+2; j=b.index(b'\n',i); m=re.match(rb'-Y (\d+) \+X (\d+)',b[i:j]); h,w=int(m[1]),int(m[2]); d=np.frombuffer(b[j+1:],np.uint8); o=np.zeros((h,w,4),np.uint8); k=0
    for y in range(h):
        k+=4
        for c in range(4):
            x=0
            while x<w:
                n=int(d[k]); k+=1
                if n>128: n-=128; o[y,x:x+n,c]=d[k]; k+=1
                else: o[y,x:x+n,c]=d[k:k+n]; k+=n
                x+=n
    return o[...,:3].astype(np.float32)*np.ldexp(1.0,o[...,3].astype(int)-136)[...,None].astype(np.float32)*(o[...,3:]>0)
def put(name,planes,q):
    im=(np.clip(np.concatenate(planes,0),0,1)*255+.5).astype('uint8'); b=io.BytesIO(); Image.fromarray(im).convert('RGB').save(b,'WEBP',quality=q,method=6); open(OUT+name+'.webp','wb').write(b.getvalue()); print(name,im.shape,round(len(b.getvalue())/1024),'KB')
M=json.load(open(OUT+'map.json')); TOP=24.0; LN=np.log2(1+TOP*15)
def light(name,src,mid,q=93):   # 亮度按对数存，灯那么亮的地方也装得下
    a=load(os.path.join(IN,src)); s=a.shape[0]//128; a=a.reshape(128,s,256,s,3).mean((1,3)); a=np.minimum(a*mid/np.median(a.mean(2)),TOP); v=np.log2(1+a*15)/LN; put(name,[v[::-1,:,c] for c in range(3)],q); M[name]=dict(w=256,h=128,p=3)
light('studio','studio_small_03_1k.hdr',.16); light('sky','blouberg_sunrise_2_1k.hdr',.30)
def shop():
    a=load(os.path.join(IN,'studio_small_03_1k.hdr')); a=a.reshape(256,2,512,2,3).mean((1,3)); a=a*.16/np.median(a.mean(2)); L=a.mean(2); el=90-(np.arange(256)+.5)/256*180; az=((np.arange(512)+.5)/512-.5)*360; E,A=np.meshgrid(el,az,indexing='ij'); s=lambda x,p,q:np.clip((x-p)/(q-p),0,1)**2*(3-2*np.clip((x-p)/(q-p),0,1))
    white=s(L,.6,1.6)                                    # 白的地方：地板、白布、灯
    cloth=white*(A>-132)*(A<-46)*(E>-42)*(E<24); lamp=white*(E>-14)*(1-(cloth>0)); floor=white*(E<=-14)*(1-(cloth>0))
    k=1-white+lamp*1.15+floor*(.012+.05*s(E,-62,-16))+cloth*(.05+.62*s(E,-30,22)**1.5)*(1-.55*s(np.abs(A+89),20,42)); a=a*k[...,None]; a=np.minimum(a,TOP); g=a.mean(2,keepdims=True); a=g+(a-g)*.22; a+=np.array([.010,.012,.016])*(1+2*s(E,-10,70))[...,None]
    v=np.log2(1+a*15)/LN; put('shop',[v[::-1,:,c] for c in range(3)],90); M['shop']=dict(w=512,h=256,p=3)
shop()
# 波纹：256 见方，两个方向的斜度加高低
n=256; rng=np.random.default_rng(7); f=np.fft.fftfreq(n)*n; kx,ky=np.meshgrid(f,f); k=np.hypot(kx,ky); k[0,0]=1; wind=np.array([.8,.6]); al=np.abs((kx*wind[0]+ky*wind[1])/k); A=np.exp(-(3.2/k)**2)*k**-1.75*(.25+.75*al**2)*np.exp(-(k/62)**2); A[0,0]=0
z=np.fft.fft2(rng.standard_normal((n,n)))*A; hh=np.real(np.fft.ifft2(z)); sx=np.real(np.fft.ifft2(1j*kx*z)); sy=np.real(np.fft.ifft2(1j*ky*z)); r=np.percentile(np.abs(np.stack([sx,sy])),99.7); hh/=np.percentile(np.abs(hh),99.7)
put('swell',[sx/r*.5+.5,sy/r*.5+.5,hh*.5+.5],86); M['swell']=dict(w=n,h=n,p=3)
open(OUT+'map.json','w').write(json.dumps(M,separators=(',',':')))
