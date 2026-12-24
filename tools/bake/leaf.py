# 叶子和羽毛的贴图。叶面、叶脉、花瓣都取自真的植物照片（来源见 docs/licenses.md），掰成几种叶形，再算出高低起伏；羽毛是一根根羽枝算出来的。
# 用法：python3 leaf.py <gltf-sample-assets/Models>。五层灰图：明暗、朝向 x、朝向 y、轮廓、叶脉（羽毛是羽轴）
import os, sys, json, io
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter as G, map_coordinates, distance_transform_edt as EDT
HERE=os.path.dirname(os.path.abspath(__file__)); OUT=os.path.join(HERE,'../../ui/src/fx/art',''); IN=sys.argv[1]; SS=3; TAU=2*np.pi
def rgba(p): return np.asarray(Image.open(os.path.join(IN,p)).convert('RGBA')).astype(float)/255
def noise(h,w,c,s):
    c=max(2,c); r=np.random.default_rng(s).random((h//c+3,w//c+3)); y,x=np.mgrid[0:h,0:w]/c; i=y.astype(int);j=x.astype(int);f=y-i;g=x-j;f=f*f*(3-2*f);g=g*g*(3-2*g); return (r[i,j]*(1-g)+r[i,j+1]*g)*(1-f)+(r[i+1,j]*(1-g)+r[i+1,j+1]*g)*f
ss=lambda x,a,b:np.clip((x-a)/(b-a),0,1)**2*(3-2*np.clip((x-a)/(b-a),0,1))
P=rgba('ScatterPlant/glTF/ScatterPlant_Plant_BaseColor.png'); S=rgba('GlassVaseFlowers/glTF/shrub_sorrel_01_color_1k.png')
def split(a):   # 红的是叶脉，绿的是叶肉；把两样分开，叶脉以后自己上色
    r,g=a[...,0],a[...,1]; v=ss(r/(r+g+1e-6),.475,.66); l=np.maximum(r*.55,g); k=a[...,3]>.5; b=G(np.where(k,l,0),26)/np.maximum(G(k*1.,26),1e-3); return v,np.where(k,l/np.maximum(b,.05),1.),k
PV,PL,PK=split(P)
def cutout(polys):
    m=Image.new('L',(1024,1024),0); d=ImageDraw.Draw(m)
    for p in polys: d.polygon(p,fill=1)
    return np.asarray(m)>0
def flood(k,seed):   # 从叶子里头一点漫出去，只要连着的
    from scipy.ndimage import label
    L,_=label(k); return L==L[seed[1],seed[0]]
LEAF1=flood(PK&~cutout([[(203,498),(197,535),(180,566),(150,592),(108,612),(108,650),(264,650),(262,498)],[(268,505),(285,552),(306,586),(346,609),(396,629),(396,650),(200,650),(200,505)]]),(150,300))
LEAF5=flood(PK&~cutout([[(603,890),(598,925),(575,958),(530,985),(470,1003),(440,1023),(640,1023),(640,890)],[(430,430),(628,430),(628,470),(605,495),(537,545),(470,600),(440,645),(430,650)],[(860,440),(822,600),(846,795),(880,850),(905,930),(945,960),(1023,960),(1023,440)]]),(560,700))
# 把一片真叶子从叶柄到叶尖摊平：s 是左右（-1…1），q 是根到尖
def blade(jx,jy,tx,ty,K,n=384):
    q=np.linspace(.0,.985,n); s=np.linspace(-1,1,n); V=np.zeros((n,n));L=V.copy(); ex=[]
    for f in q:
        y=jy+(ty-jy)*f; x=int(jx+(tx-jx)*f); r=K[int(y)]; a=x
        while a>0 and r[a]: a-=1
        b=x
        while b<1023 and r[b]: b+=1
        ex.append((x-a,b-x))
    ex=np.array(ex,float); ex=np.stack([G(ex[:,0],6),G(ex[:,1],6)],1)*.955
    Y=np.repeat((jy+(ty-jy)*q)[:,None],n,1); X=np.repeat((jx+(tx-jx)*q)[:,None],n,1)+np.where(s<0,s[None]*ex[:,:1],s[None]*ex[:,1:]); return map_coordinates(PV,[Y,X],order=1),map_coordinates(PL,[Y,X],order=1)
B=[blade(636,858,637,463,LEAF5),blade(231,400,247,11,LEAF1)]
def tap(i,s,q): n=B[i][0].shape[0]; c=[np.clip(q,0,1)*(n-1),(np.clip(s,-1,1)*.5+.5)*(n-1)]; return map_coordinates(B[i][0],c,order=1),map_coordinates(B[i][1],c,order=1)
CELL={}
def done(name,h,lum,a,v,amp=1.,soft=1.1,ao=None):   # h：高低，像素
    h=G(h,soft); gy,gx=np.gradient(h); gx=-gx*amp; gy=gy*amp; l=np.sqrt(1+gx*gx+gy*gy); H,W=a.shape[0]//SS,a.shape[1]//SS
    # 边上往外糊一圈，缩小的时候不会透出黑边
    k=a>.5; i=EDT(~k,return_distances=False,return_indices=True); f=lambda x:x[i[0],i[1]].reshape(H,SS,W,SS).mean((1,3))
    CELL[name]=[np.clip(f(lum),0,1),f(gx/l)*.5+.5,f(gy/l)*.5+.5,a.astype(float).reshape(H,SS,W,SS).mean((1,3)),np.clip(f(v),0,1)]
def relief(v,s,h):   # 叶脉陷下去、叶肉鼓起来，边上往下收一点
    near=G(v,h*.012); return (np.clip(1-near*2.2,0,1))**1.5*h*.012-G(v,1.5)*h*.0045-np.abs(s)**4*h*.010
def grid(W,H): h,w=H*SS,W*SS; y,x=np.mgrid[0:h,0:w]; return h,w,(x+.5)/h-(w/h)/2,1-(y+.5)/h   # x 以高为 1
def petiole(x,y,x0,y0,x1,y1,r0,r1,bow=0.):
    t=np.clip((y-y0)/(y1-y0),0,1); c=x0+(x1-x0)*t+bow*np.sin(t*np.pi); r=r0+(r1-r0)*t; d=(x-c)/r; return (np.abs(d)<1)&(y>=y0)&(y<=y1),d
def photo(name,W,H,V,L,K,box,joint):   # 照片里那一整片，连叶柄
    h,w,x,y=grid(W,H); x0,y0,x1,y1=box; X=x0+(x/(w/h)+.5)*(x1-x0); Y=y1+(y0-y1)*y; a=map_coordinates(K.astype(float),[Y,X],order=1,cval=0)>.5; v=map_coordinates(V,[Y,X],order=1)*a; l=map_coordinates(L,[Y,X],order=1,cval=1)
    jx,jy=((joint[0]-x0)/(x1-x0)-.5)*w/h,(y1-joint[1])/(y1-y0); m,d=petiole(x,y,jx*.2,.0,jx,jy+.012,.012,.0085,.012); m&=~a
    lum=.50*np.clip(l,.55,1.5)*(1-.18*v)+.16*v; dist=EDT(a)/h; hh=relief(v,np.clip(1-dist/.03,0,1),h)
    done(name,np.where(m,np.sqrt(np.clip(1-d*d,0,1))*h*.008,hh),np.where(m,.52,lum),a|m,np.where(m,.8,v),.85)
photo('arrow',168,256,PV,PL,LEAF1,(6,2,466,703),(230,407)); photo('heart',222,256,PV,PL,LEAF5,(396,456,944,1088),(637,868))
def lobe(x,y,bx,by,an,L,wd,i,bend=0.):   # 一瓣：从 (bx,by) 朝 an 长出去
    u=(x-bx)*np.sin(an)+(y-by)*np.cos(an); t=(x-bx)*np.cos(an)-(y-by)*np.sin(an); q=u/L; t=t-bend*L*np.clip(q,0,1)**2; w=wd(np.clip(q,0,1))*L; s=t/np.maximum(w,1e-4); v,l=tap(i,s,q**.92 if False else np.clip(q,0,1)); return (q>0)&(q<1)&(np.abs(s)<1),s,q,v,l
def saw(q,n,k,s): return k*(1-((q*n+.15*np.sin(s*3))%1))*np.clip(q*6,0,1)*(1-q)**.35
def fingers(name,W,H,by,F):
    h,w,x,y=grid(W,H); A=np.zeros((h,w),bool); sc=np.full((h,w),-9.); V=np.zeros((h,w));L=np.ones((h,w));SX=np.ones((h,w))
    for an,ln,wd,i,bend,teeth in F:
        f=lambda q:wd*np.sin(np.pi*np.clip(q,0,1)**.86*.985+.03)**.92*(1-.25*q)-saw(q,teeth,.020 if teeth else 0,0)
        a,s,q,v,l=lobe(x,y,0,by,an,ln,f,i,bend); g=np.where(a,(1-np.abs(s))*(.25+q),-9); k=g>sc; sc=np.where(k,g,sc); A|=a; V=np.where(k&a,v,V);L=np.where(k&a,l,L);SX=np.where(k&a,s,SX)
    m,d=petiole(x,y,0,0,0,by+.03,.012,.009,.014); m&=~A; hub=np.exp(-((x**2+(y-by)**2)/.0011)); V=np.maximum(V,hub*A)
    lum=.50*np.clip(L,.55,1.5)*(1-.18*V)+.16*V; done(name,np.where(m,np.sqrt(np.clip(1-d*d,0,1))*h*.008,relief(V,SX,h)),np.where(m,.52,lum),A|m,np.where(m,.8,V),.85)
fingers('palm',256,256,.31,[(-2.10,.30,.33,1,.06,6),(2.12,.31,.33,0,-.06,6),(-1.10,.50,.285,0,.07,8),(1.12,.49,.285,1,-.07,8),(0,.68,.265,0,.0,10)])
def ivy(name,W,H,by):   # 常春藤：五个角连成一整片，主脉从叶柄那儿撒开
    h,w,x,y=grid(W,H); X,Y=x,y-by; r=np.hypot(X,Y); t=np.arctan2(X,Y); TIP=[(0,.67),(-.98,.52),(1.0,.51),(-2.02,.36),(2.0,.37)]
    # 轮廓：角和角之间凹进去
    th=np.linspace(-np.pi,np.pi,721); R=np.full(721,.0)
    for a,l in TIP: d=np.abs((th-a+np.pi)%TAU-np.pi); R=np.maximum(R,l*(.44+.56*np.exp(-(d/.255)**1.35)))
    d=np.abs(np.abs(th)-np.pi); R*=1-.80*np.exp(-(d/.24)**2); R=G(R,4,mode='wrap')*(1+.012*np.sin(th*23)); e=np.interp(t,th,R); A=r<e; s=r/np.maximum(e,1e-3)
    V=np.zeros((h,w)); L=np.ones((h,w)); best=np.full((h,w),9.)
    for i,(a,l) in enumerate(TIP):
        u=X*np.sin(a)+Y*np.cos(a); c=X*np.cos(a)-Y*np.sin(a); c=c-.03*(1 if i%2 else -1)*(np.clip(u/l,0,1))**2; d=np.abs(c)/(.30*np.maximum(u,.0)+.045); k=(d<best)&(u>-.02); v,lm=tap(i%2,np.clip(c/(.36*l*(1.15-np.clip(u/l,0,1)*.75)),-1,1),np.clip(u/l,0,1)); best=np.where(k,d,best); V=np.where(k,v,V); L=np.where(k,lm,L)
    m,d=petiole(x,y,0,0,0,by+.02,.012,.009,.016); m&=~A; V=np.maximum(V,np.exp(-((X**2+Y**2)/.0006)))*A; dist=EDT(A)/h; lum=.50*np.clip(L,.55,1.5)*(1-.18*V)+.16*V
    done(name,np.where(m,np.sqrt(np.clip(1-d*d,0,1))*h*.008,relief(V,np.clip(1-dist/.05,0,1),h)+np.cos(t*5)*r*h*.03),np.where(m,.52,lum),A|m,np.where(m,.8,V),.85)
ivy('ivy',250,256,.33)
def single(name,W,H,by,wd,i,pw,teeth,bend):
    h,w,x,y=grid(W,H); f=lambda q:wd*np.sin(np.pi*np.clip(q,0,1)**pw*.985+.02)**.95*(1-.12*q)-saw(q,teeth,.016 if teeth else 0,0); a,s,q,v,l=lobe(x,y,-bend*.5,by,0,.985-by,f,i,bend); m,d=petiole(x,y,-bend*.5,0,-bend*.5,by+.02,.011,.009,.008); m&=~a
    lum=.50*np.clip(l,.55,1.5)*(1-.18*v)+.16*v; done(name,np.where(m,np.sqrt(np.clip(1-d*d,0,1))*h*.008,relief(v,s,h)),np.where(m,.52,lum),a|m,np.where(m,.8,v),.85)
single('lance',92,256,.13,.150,1,.80,0,.05); single('ovate',160,256,.15,.330,0,.70,22,-.03)
# 三小叶：整张照片，倒过来（朝上的那瓣是原来朝下的）
SG=S[...,1]; sk=S[...,3]>.5; b=G(np.where(sk,SG,0),30)/np.maximum(G(sk*1.,30),1e-3); SL=np.where(sk,SG/np.maximum(b,.05),1.); yel=S[...,0]/np.maximum(S[...,1],.02); SV=ss(yel,.70,1.02)*ss(SL,.95,1.25)*.7
from scipy.ndimage import label
LB,_=label(sk); T=LB==LB[560,120]; T=T|(LB==LB[720,220])
def tref():
    W,H=236,256; h,w,x,y=grid(W,H); jx,jy=217,618; sc=470.; by=.40; X=jx-(x)*sc/.98; Y=jy+(y-by)*sc/.98; a=map_coordinates(T.astype(float),[Y,X],order=1,cval=0)>.5
    # 三根主脉照着照片补清楚
    v=map_coordinates(SV,[Y,X],order=1)*.5; 
    for an,ln in((0.02,.38),(-2.05,.36),(2.03,.38)): u=x*np.sin(an)+(y-by)*np.cos(an); t=x*np.cos(an)-(y-by)*np.sin(an); q=np.clip(u/ln,0,1); v=np.maximum(v,np.exp(-(t/(.0065*(1.1-q)))**2)*(u>0)*(u<ln)); f=(q*7-np.abs(t)*12*(1-1.3*np.abs(t))+.25*np.sin(an*3+q*5))%1; edge=.17*np.sin(np.pi*q**.8)+1e-3; v=np.maximum(v,.30*np.exp(-((f-.5)/.10)**2)*(u>.03)*(u<ln)*(1-np.clip(np.abs(t)/edge,0,1))**.7)
    v*=a; l=map_coordinates(SL,[Y,X],order=1,cval=1); m,d=petiole(x,y,0,0,0,by+.01,.011,.008,.016); m&=~a; dist=EDT(a)/h
    done('tri',np.where(m,np.sqrt(np.clip(1-d*d,0,1))*h*.008,relief(v,np.clip(1-dist/.03,0,1),h)),np.where(m,.52,.50*np.clip(l,.5,1.5)+.10*v),a|m,np.where(m,.8,v),.85)
tref()
def petal():   # 真的花瓣，根上那截绿的收窄
    W,H=112,160; h,w,x,y=grid(W,H); X=632+x*196; Y=585-y*152; k=LB==LB[500,625]; from scipy.ndimage import binary_erosion; k=binary_erosion(k,iterations=5); I=EDT(~k,return_distances=False,return_indices=True); X=np.clip(X,0,1023).astype(int); Y=np.clip(Y,0,1023).astype(int); nr=np.random.default_rng(3).random(9); wd=(.045+.275*ss(y,0,.70))*np.sqrt(np.clip(1-(np.clip(y-.62,0,1)/(.375-.03*np.exp(-((x-.02)/.05)**2)+.010*np.sin(x*31+1)))**2.4,0,1)); a=(np.abs(x-.02*np.sin(y*3))<wd)&(y>0); l=G(S[...,:3].mean(2)[I[0][Y,X],I[1][Y,X]],1.2); l=np.where(a,l,.6); fine=l/np.maximum(G(l,14),.05); v=ss(fine,1.0,1.10)*a*(1-y*.4); dist=EDT(a)/h
    done('petal',-np.clip(1-dist/.12,0,1)**2*h*.014+v*h*.0022+(x*x)*h*.25,np.clip(.52*fine*(.55+.55*ss(y,.02,.42)),.1,1),a,v,.8)
petal()
# 羽毛：羽轴、一根根斜着的羽枝（深浅不一的细丝，不是整齐的条纹）、几处开叉、根上一撮散开的绒
def along(c,s,f,g,seed,n=512):   # 顺着羽枝拉长的细丝：c 是第几根羽枝，s 是离羽轴多远
    r=np.random.default_rng(seed).random((n,16)); r=G(r,(.6,1.0)); r=(r-r.mean())/r.std()*.22+.5; return map_coordinates(r,[(c*f)%(n-1),np.clip(s*g,0,14)],order=1,mode='wrap')
def quill(name,W,H,wl,wr,bend,base,seed,cuts,tip=5.,down=.16,rnd=0.,fluff=.0):
    h,w,x,y=grid(W,H); q=np.clip((y-base)/(1-base),0,1); X=x-bend*(y**2-.38); side=X>0; slim=np.sin(np.pi*np.clip(q,0,1)**.55*.98+.02)**.50*(1-q**tip)**.6
    m=.74; full=(.40+.60*ss(q,0,.62))*np.sqrt(np.clip(1-(np.clip(q-m,0,1)/(1-m))**2.3,0,1)); wd=np.where(side,wr,wl)*(slim*(1-rnd)+full*rnd); s=np.abs(X)/np.maximum(wd,1e-4)
    c=q-np.abs(X)*(1.25-.45*q)+1.; f1=along(c,s*3+seed,150,1.3,seed); f2=along(c,s*2+seed,52,1.,seed+20); cut=np.zeros_like(q)
    for u,sd,k in cuts: z=q-np.abs(X)*1.15-u+.012*np.sin(s*5); cut=np.maximum(cut,(np.abs(z)<.0105*s**1.8*k)*(side==(sd>0)))
    fl=np.clip((down-q)/max(down,1e-3),0,1); rag=.015+.10*(f1-.5)+.06*(f2-.5)+.42*fl*f2+fluff*f1; shaft=np.abs(X)<(.0100*(1-y)+.0026)*(1-.4*ss(y,0,base)*0); a=(s<1-np.clip(rag,0,1))&(q>0)&(cut<.5); a&=~(f1*.55+f2*.45<(fl*.72+fluff)*(.30+.70*s)-.02); a|=shaft&(y>.006)&(y<.985)
    broad=noise(h,w,16*SS,seed+7); fine=f1*.6+f2*.4-.5
    lum=.60+.46*fine-.15*s**2*(~side)-.05*s**2*side+.10*(broad-.5)+.10*np.exp(-(X/.006)**2)-.16*np.exp(-((np.abs(X)-.022)/.010)**2)*(1-.6*y)-.10*fl
    hh=(np.sqrt(np.clip(1-(s*.92)**2,0,1))*.024+.012*np.exp(-(X/.007)**2))*h+fine*1.5*SS/3+broad*h*.008; done(name,hh,lum,a,shaft*1.,.75,.9)
quill('quill',76,256,.075,.135,.10,.11,1,[(.42,1,1.),(.66,-1,.8),(.82,1,1.2)]); quill('vane',92,256,.125,.165,.06,.10,2,[(.60,1,1.),(.76,-1,1.)],7.,.16,.45)
quill('broad',102,256,.155,.185,.05,.07,5,[(.80,1,1.3),(.88,-1,.9)],8.,.12,1.); quill('covert',100,160,.235,.265,.03,.05,3,[],9.,.22,.75); quill('down',100,160,.25,.27,.0,.04,4,[],6.,.85,.4,.16)
# 排版
ROW=[['arrow','heart','palm','lance','ovate','broad'],['tri','ivy','quill','vane','covert','down','petal']]; at={}; sh=np.zeros((5,512,1024)); sh[0]=.5;sh[1]=sh[2]=.5
for r,L in enumerate(ROW):
    x=2
    for n in L:
        c=CELL[n]; h,w=c[0].shape; at[n]=[x,r*256,w,h]
        for i in range(5): sh[i,r*256:r*256+h,x:x+w]=c[i]
        x+=w+4
    print(r,x)
im=(np.clip(np.concatenate(list(sh),0),0,1)*255+.5).astype('uint8'); f=io.BytesIO(); Image.fromarray(im).convert('RGB').save(f,'WEBP',quality=74,method=6); open(OUT+'leaf.webp','wb').write(f.getvalue()); print(im.shape,len(f.getvalue())//1024,'KB')
M=json.load(open(OUT+'map.json')); M['leaf']=dict(w=1024,h=512,p=5,at=at); open(OUT+'map.json','w').write(json.dumps(M,separators=(',',':')))
