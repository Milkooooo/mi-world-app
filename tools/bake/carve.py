# 雕立体件：光线一步步走到物体表面，存下每一点朝哪边、有多凹、有多厚、是什么料。手机上再打光
import os
HERE=os.path.dirname(os.path.abspath(__file__)); os.makedirs(os.path.join(HERE,'out'),exist_ok=True)
import numpy as np, sys, time
from numba import njit, prange
O=os.path.join(HERE,'out','')
from math import sin,cos,sqrt,atan2,exp,floor,pi,acos
J=njit(cache=True,fastmath=True)
@J
def smin(a,b,k):
    h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25
@J
def smax(a,b,k): return -smin(-a,-b,k)
@J
def L3(x,y,z): return sqrt(x*x+y*y+z*z)
@J
def cone(x,y,z,ax,ay,az,bx,by,bz,ra,rb):   # 两头粗细不一样的圆棒
    vx=bx-ax;vy=by-ay;vz=bz-az;px=x-ax;py=y-ay;pz=z-az;t=max(0.,min(1.,(px*vx+py*vy+pz*vz)/(vx*vx+vy*vy+vz*vz))); return L3(px-vx*t,py-vy*t,pz-vz*t)-(ra+(rb-ra)*t)
@J
def box(x,y,z,a,b,c,r):
    qx=abs(x)-a+r;qy=abs(y)-b+r;qz=abs(z)-c+r; return L3(max(qx,0.),max(qy,0.),max(qz,0.))+min(max(qx,max(qy,qz)),0.)-r
@J
def ell(x,y,z,a,b,c):
    k=L3(x/a,y/b,z/c);g=L3(x/(a*a),y/(b*b),z/(c*c)); return k*(k-1.)/max(g,1e-6)
@J
def h1(n):
    v=sin(n*127.1+3.7)*43758.5453; return v-floor(v)
@J
def vn(x,y,z):
    i=floor(x);j=floor(y);k=floor(z);a=x-i;b=y-j;c=z-k;a=a*a*(3-2*a);b=b*b*(3-2*b);c=c*c*(3-2*c);s=0.
    for di in range(2):
        for dj in range(2):
            for dk in range(2): s+=h1(i+di+(j+dj)*57.+(k+dk)*113.)*(a if di else 1-a)*(b if dj else 1-b)*(c if dk else 1-c)
    return s
# ---- 手臂 ----  y 朝指节，x 往小指那边，z 手背朝外
KX=(-.212,-.072,.070,.200); KY=(.395,.435,.412,.350); KZ=(.02,.045,.035,.0)
@J
def flesh(x,y,z):
    d=cone(x*1.0,y,z*1.22,.0,-.16,0.,.03,-1.05,0.,.128,.205); d=smin(d,cone(x,y,z*1.15,.03,-1.05,0.,.04,-2.2,0.,.205,.225),.2)
    d=smin(d,cone(x,y,z*1.1,-.05,-.5,.03,-.05,-1.25,.04,.085,.135),.18)  # 前臂外侧的肌肉
    b=box(x+.005,y-.13,z+.045,.262-.10*max(0.,-y+.15),.27,.128,.11); d=smin(d,b,.15)
    for i in range(4):
        r=.084-.007*(i==3); kx=KX[i];ky=KY[i];kz=KZ[i]
        d=smin(d,cone(x,y,z,kx*.55,-.05,.075,kx,ky,kz+.01,.03,r*.92),.09)       # 掌骨和筋
        d=smin(d,cone(x,y,z,kx,ky,kz,kx*.97,ky+.05,kz-.30,r,r*.86),.055)        # 第一节手指往里折
        d=smin(d,cone(x,y,z,kx*.97,ky+.05,kz-.30,kx*.92,ky-.26,kz-.33,r*.86,r*.8),.03)
    d=smin(d,box(x-.005,y-.13,z+.19,.225,.235,.17,.09),.05)      # 指头攥紧了，掌心是实的
    d=smin(d,cone(x,y,z,-.17,-.12,-.03,-.345,.13,-.12,.085,.080),.10); d=smin(d,cone(x,y,z,-.345,.13,-.12,-.17,.25,-.34,.078,.066),.04)
    d+=.006*(vn(x*9,y*5,z*9)-.5)
    # 骨头顶出来的三道口子
    for i in range(3):
        cx=(KX[i]+KX[i+1])*.5;cy=(KY[i]+KY[i+1])*.5-.035; e=ell(x-cx,y-cy,z-.085,.022,.075,.09); d=smax(d,-e,.03); d=smin(d,max(ell(x-cx,y-cy,z-.075,.055,.115,.075),-e+.004),.03)
    return d
@J
def bones(x,y,z):   # 包着金属的骨头，关节上有箍和轴
    m=0.
    r1=cone(x,y,z*1.05,-.10,-.24,.02,-.09,-.62,.02,.066,.044); r1=smin(r1,cone(x,y,z,-.09,-.62,.02,-.07,-1.9,.0,.044,.075),.07)
    r2=cone(x,y,z,.09,-.27,.0,.09,-.6,.0,.046,.038); r2=smin(r2,cone(x,y,z,.09,-.6,.0,.11,-1.9,.0,.040,.088),.07); d=min(r1,r2)
    for i in range(8): d=smin(d,L3(x-(-.125+.082*(i%4)),y-(-.14+.085*(i//4)),z-.015*(i%3))-.058,.022)
    for i in range(4):
        kx=KX[i];ky=KY[i];kz=KZ[i]
        q=cone(x,y,z,kx*.62,-.02,.03,kx,ky-.02,kz,.036,.031); q=smin(q,L3(x-kx,y-ky,z-kz)-.056,.03); q=smin(q,L3(x-kx*.62,y+.02,z-.03)-.046,.03)
        q=min(q,cone(x,y,z,kx*.985,ky+.03,kz-.05,kx*.97,ky+.05,kz-.28,.036,.03)); q=min(q,cone(x,y,z,kx*.97,ky+.05,kz-.33,kx*.92,ky-.24,kz-.33,.034,.024)); d=min(d,q)
    d=min(d,cone(x,y,z,-.19,-.10,-.02,-.34,.11,-.11,.036,.030)); d=min(d,L3(x+.342,y-.125,z+.115)-.044); d=min(d,cone(x,y,z,-.342,.15,-.14,-.18,.25,-.32,.030,.022))
    # 滑轨：三条爪子平时收在这里头
    for i in range(3):
        cx=(KX[i]+KX[i+1])*.5; e=box(x-cx*.9,y+.42,z-.10,.030,.52,.030,.012); e=max(e,-box(x-cx*.9,y+.42,z-.135,.014,.50,.03,.004)); 
        if e<d: d=e;m=1.
    for k in range(4):
        yy=-.42-.36*k; e=max(sqrt((x-.0)**2+(z*1.25)**2)-(.182+.012*k),-(sqrt((x-.0)**2+(z*1.25)**2)-(.156+.012*k))); e=max(e,abs(y-yy)-.022)-.006
        if e<d: d=e;m=1.
    e=max(sqrt((y+1.62)**2+(x-.13)**2)-.12,abs(z-.02)-.17)-.012
    if e<d: d=e;m=1.
    e=max(sqrt((y+1.62)**2+(x-.13)**2)-.055,abs(z-.02)-.21)-.008
    if e<d: d=e;m=2.
    return d,m
@J
def blade(u,v,z,w,th,edge):   # 刀的横截面：中间厚、两边薄。v 横着，z 厚
    a=abs(v)/w; return (abs(z)-th*(1.-a))*(th*0+.72) if a<1 else sqrt((abs(v)-w)**2+z*z)
@J
def claws(x,y,z):   # 三条：根上厚，一路收到尖，往掌心那边弯一点，刃开在一侧
    d=9.
    for i in range(3):
        cx=(KX[i]+KX[i+1])*.5;cy=(KY[i]+KY[i+1])*.5-.1; Y=y-cy; L=(1.42,1.62,1.36)[i]; s=max(0.,min(1.,Y/L)); fan=(-.26,.02,.30)[i]
        X=x-cx-fan*s*(.45+.55*s); Z=z-.085+.34*s*s; w=.074*(.80+.35*sin(min(1.,s*3.2)*pi*.5))*(1-s**2.4)+.0015; th=.034*(1-s**1.5*.92)
        v=(X+w*.22)/w; q=th*(1-max(0.,v)*.82) if v>0 else th*(1+v*1.25)
        e=max((abs(Z)-q)*.80,(abs(X)-w)*.9); g=max(abs(X-w*.02)-.0085,abs(abs(Z)-th*.93)-.010)
        if .02<s<.62: e=max(e,-g)
        # 根上一截带槽口的锁扣
        h=max(box(X,Y-.13,Z,.058,.10,.040,.012),-box(X,Y-.13,Z-.04,.012,.07,.02,.004)); e=max(e,Y-L);e=max(e,-Y); e=min(e,h); d=min(d,e)
    return d*.85
@J
def scyth(x,y,z):   # 臂刃：一整弯月牙，根在胳膊肘的轴上，往外弓着越过手背
    cx=-1.56;cy=-.22;R=2.12; dx=x-cx;dy=y-cy;r=sqrt(dx*dx+dy*dy);a=atan2(dy,dx); a0=-.80;a1=.92; s=(a-a0)/(a1-a0); s_=max(0.,min(1.,s))
    w=(.150-.030*sin(min(1.,s_*1.6)*pi))*(1-s_**2.3)**.85*(.52+.48*sin(min(1.,s_*7.)*pi*.5))+.002; v=r-(R-.05*sin(s_*pi)); u=(v+w*.30)/w; th=.046*(1-s_*.62)
    q=th*(1-max(0.,u)*.80) if u>0 else th*(1+u*1.05); e=max((abs(z)-q)*.75,(abs(v)-w)*.9); e=max(e,(s-1.)*2.);e=max(e,-s*2.)
    g=max(abs(v+w*.10)-.010,abs(abs(z)-th*.93)-.011)
    if .13<s_<.72: e=max(e,-g)
    n=abs(s_*22.-floor(s_*22.)-.5)
    if .74<s_<.90 and abs(v+w*.10)<.016 and n<.2: e=max(e,-(abs(abs(z)-th*.9)-.010))
    m=0.
    # 肘上反着翘出去的一小根刺
    S=max(0.,min(1.,(-1.46-y)/.42)); ww=.085*(1-S**1.5)+.002; X=x-.150-.10*S*S; k=max((abs(z)-.036*(1-S*.8)*(1-abs(X)/ww*.9))*.75,abs(X)-ww);k=max(k,y+1.40);k=max(k,-1.88-y); e=min(e,k)
    h=box(x-.165,y+1.36,z,.066,.26,.080,.03); h=max(h,-box(x-.165,y+1.33,z-.085,.026,.19,.03,.01))
    if h<e: e=h;m=1.
    j=max(sqrt((x-.135)**2+(y+1.60)**2)-.115,abs(z)-.10)-.01
    if j<e: e=j;m=1.
    j=max(sqrt((x-.135)**2+(y+1.60)**2)-.050,abs(z)-.135)-.006
    if j<e: e=j;m=2.
    return e*.8,m
# ---- 鞭柄 ---- 八棱黑杆，紫金的人字纹，金箍，尾上一颗方金钻；上头一截分节的黑护套
@J
def oct_(x,z,r):
    a=abs(x);b=abs(z); return max(max(a,b),(a+b)*.70710678)-r
@J
def grip(x,y,z):
    m=0.; r=.150-.028*max(0.,min(1.,(y+1.25)/1.7)); d=max(oct_(x,z,r)-.006,max(y-.50,-1.22-y)); m=1.
    # 人字嵌条
    for k in range(4):
        yy=-1.0+.34*k; q=abs((y-yy)-abs(x)*.9)
        if q<.030 and z>0 and d<.02: d=d-.010*(1-q/.030); m=2. if q>.013 else 3.
    def_=max(oct_(x,z,r+.030),max(abs(y-.50)-.055,-9.))-.008
    if def_<d: d=def_;m=2.
    e=max(oct_(x,z,r+.022),abs(y-.40)-.018)-.005
    if e<d: d=e;m=2.
    e=max(oct_(x,z,.150+.026),abs(y+1.21)-.05)-.008
    if e<d: d=e;m=2.
    for k in range(7):
        yy=.60+.095*k; rr=.128-.0105*k; e=max(oct_(x,z,rr)-.004,abs(y-yy)-.040)-.004
        if e<d: d=e;m=1.
    e=max(sqrt(x*x+z*z)-.058,max(y-1.30,.5-y))
    if e<d: d=e;m=2.
    # 尾上的方钻
    e=(abs(x)+abs(y+1.42)*.82+abs(z)-.185)*.577
    if e<d: d=e;m=4.
    e=max(sqrt((sqrt((y+1.27)**2+x*x)-.06)**2+z*z)-.018,-9.)
    if e<d: d=e;m=2.
    # 挂环
    e=sqrt((sqrt((x-.20)**2+(y-.50)**2)-.062)**2+z*z)-.016
    if e<d: d=e;m=2.
    return d*.85,m
@J
def charm(x,y,z):  # 四瓣菱形金坠子
    a=abs(x);b=abs(y); m=2.
    q=.42; A=max(a,b);B=min(a,b); p=(A+B*2.1-.92)*.43; e=max(p,abs(z)-.10*(1-min(1.,(A+B)*.55)))
    d=e*.7; k=(a+b+abs(z)*1.4-.26)*.5
    if k<d: d=k;m=4.
    r=sqrt((a+b-.52)**2+(z)**2)-.03
    if r<d: d=r*.7;m=2.
    return d,m
# ---- 石头、冰 ----
@J
def rock(x,y,z,sd):
    d=-9.
    for i in range(16):
        a=h1(sd*31.+i)*6.2832;c=h1(sd*17.+i*3.1)*2-1;s=sqrt(1-c*c); d=smax(d,x*cos(a)*s+y*sin(a)*s+z*c-(.52+.26*h1(sd*7.+i*1.7)),.05)
    return (d+.10*(vn(x*3+sd,y*3,z*3)-.5)+.045*(vn(x*9,y*9+sd,z*9)-.5)+.02*(vn(x*24,y*24,z*24+sd)-.5))*.7
@J
def ice(x,y,z,sd,L):
    d=-9.; n=6
    for i in range(n):
        a=(i+.55*h1(sd*13.+i))*6.2832/n; r=.20+.12*h1(sd*5.+i*2.3); tp=.10+.13*h1(sd+i*7.7); d=max(d,(x*cos(a)+z*sin(a))+max(0.,y+.1)*tp*1.35+max(0.,-y-.1)*tp*.8-r)
    for i in range(3):
        a=h1(sd*3.+i*9.)*6.2832; d=max(d,(x*cos(a)+z*sin(a))*.80+y*.55-L*.46); d=max(d,(x*cos(a+1)+z*sin(a+1))*.72-y*.62-L*.42)
    return d
@J
def field(x,y,z,kd,sd):
    if kd==0: return flesh(x,y,z),0.
    if kd==1: return bones(x,y,z)
    if kd==2: return claws(x,y,z),0.
    if kd==3: return scyth(x,y,z)
    if kd==4: return grip(x,y,z)
    if kd==5: return charm(x,y,z)
    if kd==6: return rock(x,y,z,sd),0.
    return ice(x,y,z,sd,1.9),0.
@njit(cache=True,fastmath=True)
def ray(px,py,M,kd,sd,cam):
    # 从镜头走进去。返回朝向、凹进去多少、厚度、料
    ox=px*(1. if cam==0 else 1.);oy=py; t=0.; B=2.2
    for i in range(170):
        zz=B-t; s=1.-zz/cam if cam>0 else 1.; X=ox*s;Y=oy*s; a=M[0,0]*X+M[1,0]*Y+M[2,0]*zz;b=M[0,1]*X+M[1,1]*Y+M[2,1]*zz;c=M[0,2]*X+M[1,2]*Y+M[2,2]*zz
        d,m=field(a,b,c,kd,sd)
        if d<.0012: break
        t+=max(d*.8,.0015)
        if t>2*B: return 0.,0.,0.,0.,0.,0.,0.
    e=.0025; gx=field(a+e,b,c,kd,sd)[0]-field(a-e,b,c,kd,sd)[0];gy=field(a,b+e,c,kd,sd)[0]-field(a,b-e,c,kd,sd)[0];gz=field(a,b,c+e,kd,sd)[0]-field(a,b,c-e,kd,sd)[0];l=L3(gx,gy,gz)+1e-9;gx/=l;gy/=l;gz/=l
    ao=0.;w=1.
    for i in range(1,6):
        h=.022*i*i**.35; q=field(a+gx*h,b+gy*h,c+gz*h,kd,sd)[0]; ao+=(h-q)*w; w*=.72
    ao=max(0.,min(1.,1-ao*5.2))
    nx=M[0,0]*gx+M[0,1]*gy+M[0,2]*gz;ny=M[1,0]*gx+M[1,1]*gy+M[1,2]*gz;nz=M[2,0]*gx+M[2,1]*gy+M[2,2]*gz
    # 从背面再走一次：有多厚、背面朝哪边（冰要用）
    t2=0.; zf=zz
    for i in range(120):
        zz=-B+t2; s=1.-zz/cam if cam>0 else 1.; X=ox*s;Y=oy*s; a=M[0,0]*X+M[1,0]*Y+M[2,0]*zz;b=M[0,1]*X+M[1,1]*Y+M[2,1]*zz;c=M[0,2]*X+M[1,2]*Y+M[2,2]*zz
        d,_=field(a,b,c,kd,sd)
        if d<.002: break
        t2+=max(d*.8,.002)
        if t2>2*B: break
    return 1.,nx,ny,ao,max(0.,zf-zz),m,nz
@njit(parallel=True,cache=True)
def render(W,H,x0,y0,k,M,kd,sd,cam,SS,o):
    for j in prange(H*SS):
        for i in range(W*SS):
            r=ray(x0+(i+.5)/SS*k,y0-(j+.5)/SS*k,M,kd,sd,cam)
            for q in range(7): o[j,i,q]=r[q]
def rot(ax,ay,az):
    cx,sx,cy,sy,cz,sz=np.cos(ax),np.sin(ax),np.cos(ay),np.sin(ay),np.cos(az),np.sin(az)
    X=np.array([[1,0,0],[0,cx,-sx],[0,sx,cx]]);Y=np.array([[cy,0,sy],[0,1,0],[-sy,0,cy]]);Z=np.array([[cz,-sz,0],[sz,cz,0],[0,0,1]]); return X@Y@Z
def bake(name,kd,W,H,cx,cy,span,R=(0,0,0),sd=0.,cam=5.,SS=3):
    t=time.time(); o=np.zeros((H*SS,W*SS,7),np.float32); k=span/W; render(W,H,cx-span/2,cy+k*H/2,k,rot(*R),kd,sd,cam,SS,o)
    a=o[...,0]; q=o.reshape(H,SS,W,SS,7); al=q[...,0].mean((1,3)); w=np.maximum(al,1e-6)[...,None]; v=(q*q[...,:1]).mean((1,3))/w
    np.savez_compressed(O+'c_'+name+'.npz',a=al,nx=v[...,1],ny=v[...,2],ao=v[...,3],th=v[...,4],m=v[...,5],nz=v[...,6]); print(name,al.shape,round(al.mean(),3),round(time.time()-t,1),'边',al[0].max().round(2),al[-1].max().round(2),al[:,0].max().round(2),al[:,-1].max().round(2),flush=True)
ARM=(-.10,-.42,0.)
JOBS={'flesh':(0,256,536,-.02,-.62,1.32,ARM),'bones':(1,256,536,-.02,-.62,1.32,ARM),'claws':(2,256,396,-.02,1.0,1.32,ARM),'scyth':(3,216,648,.16,-.20,1.10,ARM),
 'grip':(4,136,460,0,-.06,.92,(.0,.42,0)),'charm':(5,96,96,0,0,2.1,(.15,.35,0)),
 **{f'rock{i}':(6,96,96,0,0,1.75,(i,i*2.,0),i+1.) for i in range(4)},**{f'ice{i}':(7,72,184,0,0,.98,(.25*(i-1.5),i*1.3,.12*(i-1.5)),i+3.) for i in range(4)}}
if __name__=='__main__':
    SS=int(sys.argv[1]); 
    for n in sys.argv[2:]:
        for k,v in JOBS.items():
            if k.startswith(n): bake(k,*v,SS=SS)
