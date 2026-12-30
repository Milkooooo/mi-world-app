/**
 * 把拓下来的页面还原成“画面里的亮度”。大招把整张页面画进了画面里，最后还要过一道压高光的色调（见 post.ts 的 TONE），
 * 这里照着那一步倒着算，算完再补两回：大招接手的那一下，纸还是那个白，脸还是那个色。
 * w：纸上的白最多多亮（Lab.wh）。超过的整体压下来，不一路一路地截，不然米白会变成死灰。
 */
export const PAPER = `vec3 inv(vec3 p){vec3 b=.03-.59*p,a=2.51-2.43*p;return (sqrt(b*b+a*.56*p)-b)/(2.*a)/.82;}
vec3 tn_(vec3 x){x*=.82;float m=max(x.r,max(x.g,x.b))+1e-4;vec3 q=clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);float k=clamp((m*(2.51*m+.03))/(m*(2.43*m+.59)+.14),0.,1.);vec3 h=x/m*k;h=mix(h,vec3(max(h.r,max(h.g,h.b))),smoothstep(1.6,9.,m)*.8);return mix(q,h,.62);}
vec3 page(vec3 p,float w){p=clamp(p,0.,1.);p*=.97/max(.97,max(p.r,max(p.g,p.b)));vec3 x=inv(p);for(int i=0;i<2;i++)x*=clamp(p/max(tn_(x),1e-3),.3,3.);return x*min(1.,w/max(max(x.r,max(x.g,x.b)),1e-3));}`;
