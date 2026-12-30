#version 300 es
precision highp float;
// place: 0 Ararat, 1 desert, 2 sea, 3 studio | obj: 0 pomegranate, 1 mirror sphere, 2 door, 3 bottle, 4 chrome knot
// light: 0 sunrise, 1 sunset, 2 night
// PLACE, OBJ and LIGHT are #defined per still by render.cjs
const int place=PLACE, obj=OBJ, light=LIGHT;
uniform vec2 R; uniform vec3 cam, look, tint; uniform float fov;
out vec4 O;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
 return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
const mat2 M=mat2(1.6,1.2,-1.2,1.6);
float fbm(vec2 p,int o){float a=.5,s=0.;for(int i=0;i<o;i++){s+=a*n2(p);p=M*p;a*=.5;}return s;}
float ridge(vec2 p,int o){float a=.5,s=0.;for(int i=0;i<o;i++){s+=a*(1.-abs(2.*n2(p)-1.));p=M*p;a*=.5;}return s;}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
vec3 sunD(){return normalize(light==0?vec3(.8,.42,-.55):light==1?vec3(-.23,.105,1.):vec3(.36,.52,1.));}
vec3 sunC(){return light==0?vec3(3.3,2.3,1.75):light==1?vec3(4.4,1.75,.7):vec3(.62,.82,1.25);}

float peak(vec2 p,vec2 c,float rad,float H,float e){
 vec2 q=p-c;float a=atan(q.y,q.x),d=length(q)/rad;
 d+=(fbm(p*.018,4)-.47)*.2;
 d=sqrt(d*d+.012)-.02;float k=pow(max(0.,1.-d),e);
 float gul=ridge(vec2(a*4.5,d*2.2)+c,5);
 return H*k*(1.-.30*(1.-gul)*smoothstep(0.,.25,d));}
float ground(vec2 p,int o){
 if(place==0){float far=smoothstep(60.,240.,p.y);
  float g=(fbm(p*.10,o)-.5)*1.1*smoothstep(3.,14.,length(p))+(fbm(p*.02,4)-.45)*7.*smoothstep(25.,110.,p.y);
  if(p.y>120.){g+=peak(p,vec2(150.,560.),350.,232.,1.35)+peak(p,vec2(-165.,560.),185.,122.,1.3);}
  return g;}
 if(place==1){vec2 q=p*.052;q+=vec2(fbm(q*.8,3),fbm(q*.8+7.,3))*1.5;
  float s=fract(q.y*.42+q.x*.17);float d=s<.68?pow(s/.68,1.5):pow((1.-s)/.32,1.15);
  float a=smoothstep(4.,30.,length(p-vec2(0,-2)));
  float g=d*mix(.3,5.6,a)+(fbm(p*.02,3)-.5)*11.*smoothstep(25.,120.,p.y);
  return g-.3;}
 return 0.;}
vec3 oc(){return vec3(0,obj==0?2.58:obj==1?3.9:obj==3?2.7:obj==4?3.4:0.,0);}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float box(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
float person(vec3 p){p-=vec3(place==3?99.:1.9,ground(vec2(1.9,-5.2),4),-5.2);
 if(length(p)>3.)return length(p)-2.;
 p.xz*=rot(.35);p*=.92;vec3 q=vec3(abs(p.x),p.yz);
 float y=clamp(p.y,.42,1.0);float d=(length(vec3(p.x*.86,p.y-y,p.z*1.35))-mix(.215,.135,(y-.42)/.58))*.72;d=max(d,.36-p.y);
 d=smin(d,length((q-vec3(.10,1.06,0))*vec3(1.,1.3,1.1))-.095,.08);
 vec3 a=vec3(.215,1.02,0),b=vec3(.27,.52,-.03),pa=q-a,ba=b-a;d=smin(d,length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.))-.055,.05);
 vec3 l=q-vec3(.085,0,p.x>0.?.05:-.05);l.y-=clamp(l.y,.04,.45);d=min(d,length(l)-.062);
 d=min(d,length(vec3(p.x,p.y-clamp(p.y,1.08,1.2),p.z))-.05);d=min(d,length((p-vec3(0,1.32,0))*vec3(1.1,.92,1.))-.105);
 return d;}
// x dist, y material: 2 pom,3 mirror,4 door frame,5 light slab,6 seed,7 bottle,8 chrome,9 cap,10 person,11 door leaf
vec2 U(vec2 a,vec2 b){return a.x<b.x?a:b;}
vec2 mapO(vec3 p){vec2 r=vec2(1e5,0);
 vec3 q=p-oc();
 float bd=length(p-vec3(0,3,0));
 if(bd>8.5)r=vec2(bd-7.6,0);
 else if(obj==0){
  q.xy*=rot(-.24);q.yz*=rot(.16);
  float a=atan(q.z,q.x);vec3 e=q*vec3(1.,1.07,1.);
  float d=length(e)-3.-.07*cos(a*6.)*smoothstep(3.4,.4,abs(q.y))*1.;
  d-=.16*exp(-6.*dot(q.xz,q.xz)*.25)*step(0.,q.y);
  float y=q.y-2.72;float rr=length(q.xz);
  float rad=.50+.30*y*y+.10*y;float top=.72+.52*(abs(fract(a*6./6.2832)-.5)*-2.+.75);
  float tube=max(abs(rr-rad)-.075,max(y-top,-y-.3))*.6;
  d=smin(d,tube,.35);r=vec2(d*.85,2);
  for(int i=0;i<6;i++){float f=float(i);vec2 c=vec2(-3.5-.62*f+2.9*step(2.5,f),-3.4+.9*mod(f*1.37,2.1)-1.3*step(2.5,f));
   vec3 s=p-vec3(c.x,ground(c,4)+.24,c.y);s.xz*=rot(f*2.1);s.x*=.72;s.y+=s.x*.12;
   r=U(r,vec2((length(s)-.31+.05*s.x)*.72,6));}
 }else if(obj==1)r=vec2(length(q)-3.,3);
 else if(obj==2){
  vec3 f=p-vec3(0,3.1,0);
  float fr=max(box(f,vec3(1.95,3.35,.28),.05),-box(f+vec3(0,.3,0),vec3(1.5,3.3,1.),.02));
  r=vec2(fr,4);r=U(r,vec2(box(f+vec3(0,.2,-.1),vec3(1.52,3.2,.02),.0),5));
  r=U(r,vec2(box(p-vec3(0,.02,-.4),vec3(2.2,.14,.9),.03),4));
  vec3 d=p-vec3(-1.5,3.0,-.25);d.xz*=rot(-2.0);d.x-=1.48;
  float l=box(d,vec3(1.46,3.02,.08),.03);
  vec3 g=d;g.y=abs(g.y)-1.42;l=max(l,-(box(g,vec3(1.05,1.1,.2),.04)-0.)+0.*l-.0);
  l=min(l,box(g,vec3(1.0,1.05,.045),.03));r=U(r,vec2(l,11));
  r=U(r,vec2(length(d-vec3(1.22,0,.0))-.17,9));
 }else if(obj==3){q.xz*=rot(.42);
  r=vec2(box(q,vec3(2.0,2.3,.95),.32),7);
  float c=max(length(q.xz)-.62,abs(q.y-2.5)-.28)-.03;r=U(r,vec2(c,9));
  r=U(r,vec2(max(length(q.xz)-1.02,abs(q.y-3.62)-.82)-.08,12));
 }else if(obj==4){q.xz*=rot(.5);q.xy*=rot(.35);
  float a=atan(q.z,q.x),l=length(q.xz);float d=1e5;
  for(int i=0;i<2;i++){float t=(a+6.2832*float(i))*1.5;vec2 c=vec2(l-2.05-.82*cos(t),q.y-1.0*sin(t));d=min(d,length(c)-.62);}
  r=vec2(d*.62,8);}
 return U(r,vec2(person(p),10));}
vec2 map(vec3 p){return mapO(p);}
vec3 nO(vec3 p){vec2 e=vec2(.0015,0);return normalize(vec3(mapO(p+e.xyy).x-mapO(p-e.xyy).x,mapO(p+e.yxy).x-mapO(p-e.yxy).x,mapO(p+e.yyx).x-mapO(p-e.yyx).x));}
vec3 nG(vec2 p,float t){float e=max(.012,t*.0011);
 return normalize(vec3(ground(p-vec2(e,0),8)-ground(p+vec2(e,0),8),2.*e,ground(p-vec2(0,e),8)-ground(p+vec2(0,e),8)));}

vec3 sky(vec3 d,bool disc){
 if(place==3){float y=d.y*.5+.5;vec3 c=mix(tint*.55,tint*1.15,smoothstep(.2,.9,y));
  if(disc)return c;
  c+=vec3(5.)*smoothstep(.10,.0,box(vec3(d.x-.75,d.y-.55,0),vec3(.2,.42,1),.03))*step(d.z,.3);
  c+=vec3(2.2)*smoothstep(.08,.0,box(vec3(d.x+.85,d.y-.35,0),vec3(.10,.5,1),.02));
  c*=mix(.12,1.,smoothstep(-.5,.1,d.y));c*=1.-.9*smoothstep(.12,.0,abs(d.y-.28+.25*d.x))*step(.2,abs(d.x));return c;}
 vec3 s=sunD();float y=max(d.y,0.),m=max(dot(d,s),0.);vec3 c;
 if(light==0){c=mix(vec3(1.0,.52,.42),vec3(.17,.36,.68),pow(smoothstep(0.,.62,y),.62));c=mix(c,vec3(1.05,.80,.62),.55*exp(-y*13.));}
 else if(light==1){c=mix(vec3(1.05,.34,.13),vec3(.13,.09,.27),pow(smoothstep(0.,.60,y),.55));c+=vec3(1.,.42,.10)*pow(m,7.)*.55+vec3(1.,.6,.25)*pow(m,60.)*.9;}
 else{c=mix(vec3(.085,.155,.29),vec3(.008,.016,.05),pow(smoothstep(0.,.7,y),.6));c+=vec3(.15,.24,.42)*pow(m,14.)*.55+vec3(.4,.5,.7)*pow(m,220.)*.35;
  vec2 g=vec2(atan(d.x,d.z),d.y)*150.;vec2 id=floor(g);float k=h1(id);vec2 o=fract(g)-.5-(vec2(h1(id+3.),h1(id+9.))-.5)*.7;
  c+=step(.93,k)*smoothstep(.16*fract(k*77.)+.05,0.,length(o))*vec3(.9,.95,1.1)*(.3+fract(k*913.))*smoothstep(.02,.25,y);}
 if(d.y>0.){vec2 q=d.xz/(d.y+.11);float f=fbm(q*vec2(.55,1.25)+3.+fbm(q*.9,4)*1.1,7);
  float k=smoothstep(.47,.82,f)*smoothstep(.0,.12,d.y);
  float th=smoothstep(.55,.9,f);
  vec3 cc=light==0?mix(vec3(1.25,.92,.82),vec3(.72,.60,.70),th):light==1?mix(vec3(1.7,.62,.28),vec3(.36,.13,.20),smoothstep(.0,.6,th+y*.6)):mix(vec3(.13,.19,.31),vec3(.03,.045,.09),th);
  c=mix(c,cc,k*.85);}
 if(disc){float a=acos(clamp(dot(d,s),-1.,1.));
  if(light==1)c=mix(c,vec3(9.,5.6,2.6),smoothstep(.040,.036,a));
  if(light==2){float r=.075;vec3 u=normalize(cross(vec3(0,1,0),s)),v=cross(s,u);vec2 q=vec2(dot(d,u),dot(d,v))/r;
   float mk=smoothstep(1.02,.98,length(q));float z=sqrt(max(0.,1.-dot(q,q)));float cr=fbm(q*2.2+5.,7);
   c=mix(c,vec3(1.5,1.42,1.25)*(.45+.75*smoothstep(.3,.65,cr))*(.55+.45*z),mk);}}
 return c;}
vec3 fogC(vec3 d){vec3 f=vec3(d.x,.035,d.z);return sky(normalize(f),false);}
float shadow(vec3 p,vec3 l){float r=1.,t=.05;for(int i=0;i<70;i++){vec3 q=p+l*t;float d=mapO(q).x;if(place<2)d=min(d,(q.y-ground(q.xz,3))*.6);
  r=min(r,.5+.5*d/(.045*t+.01));if(r<0.)break;t+=clamp(d,.05,3.);if(t>90.)break;}r=max(r,0.);return r*r*(3.-2.*r);}
float ao(vec3 p,vec3 n){float s=0.,w=1.;for(int i=1;i<7;i++){float h=.16*float(i)*float(i)*.35;float d=min(mapO(p+n*h).x,place==2?1e5:p.y+n.y*h-ground(p.xz+n.xz*h,3));s+=w*max(0.,h-d);w*=.7;}return clamp(1.-.75*s,.22,1.);}
// t, material (1 ground)
vec2 march(vec3 o,vec3 d,int N){float t=.02;float far=place==3?90.:900.;
 for(int i=0;i<N;i++){vec3 p=o+d*t;vec2 a=mapO(p);float g;
  if(place==2||place==3)g=d.y<0.?p.y/max(-d.y,.0001):1e5;else{g=(p.y-ground(p.xz,t<60.?6:5))*(p.z>120.?.42:.5);if(p.y>240.&&d.y>0.)g=1e5;}
  if(a.x<.0007*t+.0004&&a.y>1.)return vec2(t,a.y);
  if(g<.0006*t+.0004)return vec2(t,1.);
  t+=min(a.x,g);if(t>far)break;}
 return vec2(-1.);}
vec3 doorGlow(vec3 p,vec3 n){if(obj!=2)return vec3(0);vec3 l=vec3(0,2.7,-.3)-p;float d2=dot(l,l);vec3 L=l/sqrt(d2);
 float spill=smoothstep(1.55-p.z*.55+.4,1.2-p.z*.42-.2,abs(p.x))*step(p.z,-.2);
 return vec3(2.6,1.55,.72)*(light==2?4.2:light==1?2.4:1.0)*max(dot(n,L),.04)*max(L.z*.9+.12,0.)/(1.+d2*.045)*(.25+spill);}
vec3 lit(vec3 alb,vec3 p,vec3 n,float sh,float a){
 if(place==3){float k=max(dot(n,normalize(vec3(.6,.9,-.6))),0.);return alb*(vec3(1.7)*k*sh+tint*.45*a+.28*a);}
 vec3 s=sunD();float bounce=max(-n.y*.5+.5,0.);
 vec3 amb=light==0?vec3(.46,.50,.66):light==1?vec3(.46,.26,.34):vec3(.045,.075,.15);
 vec3 c=sunC()*max(dot(n,s),0.)*sh+amb*(.55+.45*n.y)*a*1.25+amb*bounce*.45*a;
 if(light==1)c+=vec3(.42,.17,.12)*max(dot(n,normalize(vec3(.3,.4,-1.))),0.)*a;
 if(light==2)c+=vec3(.045,.07,.13)*max(dot(n,normalize(vec3(-.5,.5,-1.))),0.)*a;
 return alb*(c+doorGlow(p,n)*a);}
vec3 gcol(vec3 p,vec3 d,float t,bool sec){
 if(place==3){float a=ao(p,vec3(0,1,0));float sh=shadow(p+vec3(0,.01,0),normalize(vec3(.6,.9,-.6)));
  return mix(tint*(.32+.68*sh)*(.35+.65*a)*1.02,sky(vec3(d.x,0.,d.z),true),smoothstep(12.,42.,length(p.xz)));}
 vec3 n=nG(p.xz,t);vec3 alb;
 if(place==0){
  float hz=p.y+18.*(fbm(p.xz*.03,5)-.5);
  float grain=fbm(p.xz*vec2(5.,2.2),5);
  vec3 field=mix(vec3(.30,.21,.085),vec3(.62,.46,.19),grain);field=mix(field,vec3(.24,.27,.10),smoothstep(.45,.65,fbm(p.xz*.09+4.,5))*.75);
  if(p.z<60.)n=normalize(n+vec3(fbm(p.xz*7.,3)-.44,0.,fbm(p.xz*7.+9.,3)-.44)*.9/(1.+t*.02));
  vec3 rock=mix(vec3(.20,.165,.17),vec3(.33,.26,.23),fbm(p.xz*.06,5));
  alb=mix(field,rock,smoothstep(12.,45.,p.y));
  alb=mix(alb,vec3(.93,.95,1.),smoothstep(74.,98.,hz)*smoothstep(.36,.60,n.y+.0016*max(p.y-90.,0.)));
 }else{alb=mix(vec3(.70,.38,.20),vec3(.86,.55,.32),fbm(p.xz*.2,4));
  float w=dot(p.xz,vec2(.35,1.))*5.5+fbm(p.xz*.5,4)*9.;n=normalize(n+vec3(.35,0,1.)*cos(w)*.16/(1.+t*.025));alb*=.94+.1*h1(floor(p.xz*60.));}
 float sh=t<200.?shadow(p+n*.03,sunD()):1.;
 if(p.z>120.){float g=1.,u=6.;vec3 s=sunD();for(int i=0;i<24;i++){vec3 q=p+s*u;g=min(g,(q.y-ground(q.xz,4))/u*9.+1.);u*=1.28;}sh=clamp(g,0.,1.);}
 vec3 c=lit(alb,p,n,sh,t<70.?ao(p,n):1.);
 return c;}
float fogA(float t){if(place==3)return 0.;float k=place==0?.00125:place==1?.0042:.0040;return .94*(1.-exp(-pow(t*k,1.15)));}
#define W(u) (fbm((u)*vec2(.35,.85),6)*1.5+.22*fbm((u)*vec2(2.1,3.3)+5.,4))
// Surfaces return their own light; `nx` is the one ray they pass on and `w` its weight (GLSL has no recursion).
struct Hit{vec3 c,o,nx,w;};
Hit water(vec3 p,vec3 d,float t){vec2 q=p.xz;float e=.02+t*.0016;float A=.34/(1.+t*.018);
 float w0=W(q);vec3 n=normalize(vec3(-(W(q+vec2(e,0))-w0)/e*A*.55,1.,-(W(q+vec2(0,e))-w0)/e*A*.55));
 vec3 r=reflect(d,n);r.y=abs(r.y)+.004;r=normalize(r);float F=.03+.97*pow(1.-max(dot(-d,n),0.),5.);
 vec3 base=light==0?vec3(.05,.20,.25):light==1?vec3(.10,.045,.075):vec3(.006,.018,.040);
 vec3 rf=vec3(0);
 float g=pow(max(dot(r,sunD()),0.),light==2?380.:300.);
 float k=clamp(F*1.05,0.,1.);vec3 c=base*(1.-k)+sunC()*g*(light==2?2.4:3.)*(.15+F);
 return Hit(c+doorGlow(p,vec3(0,1,0))*base*2.4,p+vec3(0,.02,0),r,vec3(k));}
vec3 omat(vec3 p,vec3 d,float m,float t,inout Hit H){
 vec3 n=nO(p);float a=ao(p,n);float sh=place==3?1.:shadow(p+n*.03,sunD());vec3 r=reflect(d,n);float F=.04+.96*pow(1.-max(dot(-d,n),0.),5.);
 H.o=p+n*.03;H.nx=r;H.w=vec3(0);
 if(m==3.){H.w=vec3(.91,.92,.94);return vec3(0);}
 if(m==8.){H.w=mix(vec3(.96,.93,.92),vec3(1),F);return vec3(0);}
 if(m==9.){H.w=vec3(1.,.78,.42);return vec3(0);}
 if(m==12.){H.w=vec3(.05+F)*.9;return lit(vec3(.02),p,n,sh,a);}
 if(m==5.)return vec3(3.4,2.2,1.15)*(.75+.5*smoothstep(6.,0.,p.y))*(light==0?1.:light==1?1.25:1.35);
 if(m==10.)return lit(vec3(.05,.03,.035),p,n,sh,a);
 if(m==4.){H.w=vec3(F*.25);return lit(vec3(.80,.72,.62),p,n,sh,a);}
 if(m==11.){H.w=vec3(F*.6);return lit(vec3(.80,.045,.03),p,n,sh,a);}
 if(m==6.){vec3 c=lit(vec3(.75,.02,.05),p,n,mix(.4,1.,sh),a);c+=vec3(.55,.02,.05)*pow(1.-abs(dot(n,d)),1.5)*(light==2?.15:.6);H.w=vec3(F+.05);return c;}
 if(m==2.){vec3 q=p-oc();q.xy*=rot(-.24);q.yz*=rot(.16);float an=atan(q.z,q.x);
  float f=fbm(vec2(an*2.6,q.y*.7)*1.6+3.,6);float st=fbm(vec2(an*16.,q.y*.7),5);
  vec3 c=mix(vec3(.50,.012,.022),vec3(.80,.085,.04),smoothstep(.35,.68,f));
  c=mix(c,vec3(.88,.42,.13),smoothstep(.56,.85,st*.6+f*.45)*.26);
  c=mix(c,vec3(.80,.36,.12),smoothstep(2.6,3.7,q.y)*.6);
  float sp=n2(vec2(an*26.,q.y*11.));c*=1.-.2*smoothstep(.72,.95,sp);
  n=normalize(n+(vec3(n2(p.xy*9.),n2(p.yz*9.),n2(p.zx*9.))-.5)*.05);
  vec3 h=normalize(sunD()-d);float sc=pow(max(dot(n,h),0.),70.)*sh*(place==3?0.:1.);
  H.w=vec3((F*.75+.025)*a);return lit(c,p,n,sh,a)+sunC()*sc*.22;}
 if(m==7.){ // glass bottle: refract through, absorb by thickness
  vec3 q=refract(d,n,1./1.38);vec3 o=p-n*.02;float u=.05;for(int i=0;i<90;i++){float dd=-mapO(o+q*u).x;if(dd<.002)break;u+=max(dd,.01);}
  vec3 e=o+q*u;vec3 n3=-nO(e);vec3 x=refract(q,n3,1.38);if(dot(x,x)<.01)x=reflect(q,n3);
  H.o=e-n3*.06;H.nx=x;float lq=smoothstep(4.05,4.0,e.y)*smoothstep(4.12,4.02,p.y);
  vec3 ab=exp(-u*mix(vec3(.03),vec3(.05,.62,.85),lq));
  H.w=ab*.95;return sky(r,false)*(F+.05)+lq*vec3(.09,.012,.01);}
 return vec3(1,0,1);}
vec3 trace(vec3 o,vec3 d){vec3 sum=vec3(0),w=vec3(1);
 for(int b=0;b<4;b++){
  vec2 h=march(o,d,b==0?520:170);
  if(h.x<0.){sum+=w*sky(d,b==0||place!=3);break;}
  vec3 p=o+d*h.x;Hit H=Hit(vec3(0),p,d,vec3(0));
  if(h.y==1.){if(place==2)H=water(p,d,h.x);else H.c=gcol(p,d,h.x,b>0);}else H.c=omat(p,d,h.y,h.x,H);
  float f=fogA(h.x);sum+=w*mix(H.c,fogC(d),f);w*=H.w*(1.-f);
  if(max(w.x,max(w.y,w.z))<.02)break;
  o=H.o;d=H.nx;
  if(b==3){sum+=w*sky(d,false);}
 }return sum;}
vec3 aces(vec3 x){return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 u=(2.*gl_FragCoord.xy-R)/R.y;
 vec3 f=normalize(look-cam),s=normalize(cross(vec3(0,1,0),f)),v=cross(f,s);vec3 d=normalize(f*fov+s*u.x+v*u.y);
 vec3 c=trace(cam,d);
 if(place!=3){float m=max(dot(d,sunD()),0.);if(light==1)c+=vec3(1.,.42,.14)*pow(m,18.)*.20;
  if(obj==2){vec3 l=normalize(vec3(0,2.9,0)-cam);c+=vec3(1.,.55,.22)*pow(max(dot(d,l),0.),90.)*(light==2?.20:light==1?.12:.03);}}
 c*=light==2&&place!=3?1.55:place==3?.86:light==0?.74:.92;c=aces(c);c=pow(c,vec3(1./2.2));
 vec2 w=gl_FragCoord.xy/R-.5;c*=1.-.42*dot(w,w);c+=(h1(gl_FragCoord.xy)-.5)*.022;O=vec4(c,1);}
