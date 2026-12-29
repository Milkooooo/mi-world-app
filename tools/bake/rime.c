// 霜花：相场法（Kobayashi 1993）让冰自己从过冷的水汽里长出来，记下每一点是什么时候冻上的
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <omp.h>
#define W 1160
#define H 2576
#define I(x,y) ((y)*W+(x))
static float p[W*H],q[W*H],T[W*H],T2[W*H],ex[W*H],ey[W*H],ar[W*H],th0[W*H],ep[W*H];
static unsigned rs=12345; static float rnd(){rs=rs*1664525u+1013904223u;return (rs>>8)/16777216.f;}
int main(int c,char**v){int steps=atoi(v[1]);float K=atof(v[2]);int N=atoi(v[3]);rs=atoi(v[4]);
 float dx=0.03,dt=0.0002,tau=0.0003,eb=0.010,dl=0.040,al=0.9,gm=10,a=0.01;
 // 种子：三枚钉子 + 手机边框一圈 + 零星几个；每颗自己的朝向
 static int sx[400],sy[400];static float so[400];int n=0;
 float nail[3][2]={{-0.42,-1.18},{0.70,0.30},{-0.34,1.98}};
 for(int k=0;k<3;k++){sx[n]=(nail[k][0]*165+206)/412*W;sy[n]=(457.5-nail[k][1]*165)/915*H;so[n]=rnd()*1.047;n++;}
 for(int k=0;k<N;k++){float u=rnd()*4;int s=(int)u;u-=s;sx[n]=s==0?3:s==1?W-4:u*(W-8)+4;sy[n]=s<2?u*(H-8)+4:s==2?3:H-4;so[n]=rnd()*1.047;n++;}
 for(int y=0;y<H;y++)for(int x=0;x<W;x++){float b=1e9;int bi=0;for(int k=0;k<n;k++){float d=hypotf(x-sx[k],y-sy[k])*(k<3?0.55f:1.f);if(d<b){b=d;bi=k;}}{float X=x/(float)W,Y=y/(float)W;th0[I(x,y)]=so[bi]+0.42f*sinf(X*3.1f+Y*2.3f+bi)+0.26f*sinf(Y*6.7f-X*4.1f+bi*2.1f);}p[I(x,y)]=0;T[I(x,y)]=0;ar[I(x,y)]=-1;}
 for(int k=0;k<n;k++)for(int j=-3;j<4;j++)for(int i=-3;i<4;i++){int x=sx[k]+i,y=sy[k]+j;if(x>0&&y>0&&x<W-1&&y<H-1&&i*i+j*j<10){p[I(x,y)]=1;ar[I(x,y)]=0;}}
 static float nz[65536];for(int i=0;i<65536;i++)nz[i]=rnd()-0.5f;
 for(int s=1;s<=steps;s++){int o1=rnd()*65536;
 #pragma omp parallel for schedule(static)
 for(int y=1;y<H-1;y++)for(int x=1;x<W-1;x++){int i=I(x,y);float gx=(p[i+1]-p[i-1])/(2*dx),gy=(p[i+W]-p[i-W])/(2*dx);if(gx==0&&gy==0){ep[i]=eb;ex[i]=ey[i]=0;continue;}float t=6*(atan2f(gy,gx)-th0[i]),e=eb*(1+dl*cosf(t)),de=-eb*6*dl*sinf(t);ep[i]=e;ex[i]=e*de*gx;ey[i]=e*de*gy;}
 #pragma omp parallel for schedule(static)
 for(int y=2;y<H-2;y++)for(int x=2;x<W-2;x++){int i=I(x,y);float P=p[i];float lT=(2*(T[i+1]+T[i-1]+T[i+W]+T[i-W])+T[i+W+1]+T[i+W-1]+T[i-W+1]+T[i-W-1]-12*T[i])/(3*dx*dx);
  float d=0;float s9=p[i+1]+p[i-1]+p[i+W]+p[i-W];if(P>0||s9>0){float lp=(2*s9+p[i+W+1]+p[i+W-1]+p[i-W+1]+p[i-W-1]-12*P)/(3*dx*dx),e2=ep[i]*ep[i],gx=(p[i+1]-p[i-1])/(2*dx),gy=(p[i+W]-p[i-W])/(2*dx),ax=(ep[i+1]*ep[i+1]-ep[i-1]*ep[i-1])/(2*dx),ay=(ep[i+W]*ep[i+W]-ep[i-W]*ep[i-W])/(2*dx);
   float m=al/3.14159f*atanf(gm*(1-T[i]))*1.f;d=((ey[i+1]-ey[i-1])/(2*dx)*1.f-(ex[i+W]-ex[i-W])/(2*dx)+e2*lp+ax*gx+ay*gy+P*(1-P)*(P-0.5f+m)+a*P*(1-P)*nz[(i*7+o1)&65535]*3)*dt/tau;}
  q[i]=P+d;T2[i]=T[i]+dt*lT+K*d;if(ar[i]<0&&q[i]>0.5f)ar[i]=s;}
 #pragma omp parallel for schedule(static)
 for(int y=2;y<H-2;y++)for(int x=2;x<W-2;x++){int i=I(x,y);p[i]=q[i];T[i]=T2[i];}
 for(int x=0;x<W;x++){T[I(x,0)]=T[I(x,1)]=T[I(x,2)];T[I(x,H-1)]=T[I(x,H-2)]=T[I(x,H-3)];}for(int y=0;y<H;y++){T[I(0,y)]=T[I(1,y)]=T[I(2,y)];T[I(W-1,y)]=T[I(W-2,y)]=T[I(W-3,y)];}
 }
 FILE*f=fopen(v[5],"wb");fwrite(ar,4,W*H,f);fwrite(p,4,W*H,f);fclose(f);return 0;}
