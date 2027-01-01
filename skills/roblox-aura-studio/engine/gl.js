import * as THREE from"/node_modules/three/build/three.module.js";export{THREE};
export const V3=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
export const SIM={on:0};export const G={};const u=(n,v)=>G[n]={value:v};u("uLens",new THREE.Vector2(0,50));
u("uPass",0);u("uTime",0);u("uSunDir",V3(-.5,.6,.5));u("uSunCol",V3(3,2.9,2.7));u("uSunM",new THREE.Matrix4());u("uSunS",null);
u("uSkyD",[V3(),V3()]);u("uSkyC",[V3(),V3()]);u("uSkyM",[new THREE.Matrix4(),new THREE.Matrix4()]);u("uSkyS0",null);u("uSkyS1",null);
u("uHor",V3(.62,.7,.82));u("uZen",V3(.3,.38,.5));u("uGnd",V3(.62,.68,.78));u("uBnc",V3(.4,.45,.52));u("uFogC",V3(.4,.47,.57));u("uFogD",.0016);
u("uRim",V3());u("uRimD",V3(0,.4,-1));
u("uGold",new THREE.Vector4(0,0,0,0)); // x: half gap, y: intensity, z: plane z near, w: on
u("uGapP",new THREE.Vector4(0,0,60,0)); // ground: gap, zNear(hero), slope, lift
u("uPL",new THREE.Vector4(0,0,0,0));u("uPLc",V3(1,.72,.38));u("uDeco",null);u("uFlash",0);u("uSil",0);u("uFur",1);
u("uVol",new THREE.Vector4(.26,.72,28.,.0024));u("uVolC",V3(1.,.74,.42));u("uVel",new THREE.Vector4(0,0,0,0));
const LIB=`precision highp float;precision highp int;precision highp sampler2DShadow;
uniform int uPass;uniform float uTime;uniform vec3 cameraPosition;
#define sat(x) clamp(x,0.,1.)
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+1.),f.x),f.y),f.z);}
float vn2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+17.1;a*=.5;}return s;}
float fbm2(vec2 p){float a=.5,s=0.;mat2 m=mat2(.8,.6,-.6,.8);for(int i=0;i<5;i++){s+=a*vn2(p);p=m*p*2.03+7.1;a*=.5;}return s;}
uniform vec4 uGapP;
// feet prints: xy centre, z angle, w depth
uniform vec4 uFoot[24];uniform float uHill;
float prints(vec2 p){float d=0.;for(int i=0;i<24;i++){vec4 f=uFoot[i];if(f.w<=0.)continue;vec2 q=p-f.xy;if(dot(q,q)>9.)continue;float c=cos(f.z),s=sin(f.z);q=vec2(c*q.x-s*q.y,s*q.x+c*q.y);float e=length(q/vec2(1.05,1.5));d+=f.w*(-smoothstep(1.05,.72,e)+.38*exp(-pow((e-1.22)/.2,2.)));}return d;}
float groundH(vec2 p){float h=(fbm2(p*.035)-.5)*3.2*smoothstep(8.,60.,length(p*vec2(.7,1.)))*uHill+(vn2(p*.22)-.5)*.42+(vn2(p*.7+4.)-.5)*.1;return h+prints(p);}
`;
const VS=`${LIB}
in vec3 position;
#ifndef STRAND
in vec3 normal;
#endif
#ifdef VC
in vec4 col;
#endif
#ifdef INST
in vec4 i0;in vec4 i1;in vec4 i2;in vec4 i3;
#endif
#ifdef STRAND
in vec3 rP;in vec3 rD;in vec3 rB;in vec4 rV;in vec3 rC;uniform vec3 uWind;uniform float uJaw;
#endif
uniform mat4 modelMatrix,viewMatrix,projectionMatrix;
out vec3 vP,vN,vO,vON;out vec4 vC;out float vS;flat out vec4 vI;
#ifdef VDEF
VDEF
#endif
void main(){vec3 p=position,n=vec3(0,1,0);vC=vec4(1,1,1,0);vS=0.;vI=vec4(0);
#ifndef STRAND
 n=normal;
#endif
#ifdef VC
 vC=col;
#endif
 mat4 M=modelMatrix;
#ifdef INST
 mat4 I=mat4(vec4(i0.x,i1.x,i2.x,0),vec4(i0.y,i1.y,i2.y,0),vec4(i0.z,i1.z,i2.z,0),vec4(i0.w,i1.w,i2.w,1));M=M*I;vI=i3;
#endif
#ifdef STRAND
 float s=position.y,L=rV.x;vec3 q=rP+rD*L*s+(rB*L+uWind*L*L*(.6+.4*sin(uTime*5.+rP.x*3.+rP.y*2.)))*s*s;vec3 tg=normalize(rD+2.*(rB+uWind*L)*s);
 {float a1=rV.w*43.,a2=rV.w*91.;q+=vec3(sin(s*(4.+3.*rV.w)+a1),0.,cos(s*(5.+2.*rV.w)+a2))*L*.022*s;}q.y-=uJaw*smoothstep(1.3,.6,rP.y)*step(.1,uJaw);
 vO=q;vON=rD;vec3 wp=(M*vec4(q,1)).xyz,wt=normalize(mat3(M)*tg);float sc=length(M[0].xyz);
 vec3 side=normalize(cross(wt,cameraPosition-wp));if(uPass==1)side=normalize(cross(wt,vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2])));
 wp+=side*position.x*rV.y*sc*mix(1.,.12,s*s);vP=wp;vN=wt;vON=normalize(mat3(M)*rD);vC=vec4(rC,rV.z);vS=s;vI=vec4(rV.w);
#else
#ifdef VDEF
 deform(p,n);
#endif
 vO=p;vON=n;vP=(M*vec4(p,1)).xyz;vN=normalize(mat3(M)*n);
#endif
 gl_Position=projectionMatrix*viewMatrix*vec4(vP,1);}`;
const FS=`${LIB}
in vec3 vP,vN,vO,vON;in vec4 vC;in float vS;flat in vec4 vI;out vec4 oC;
uniform mat4 modelMatrix;
uniform vec3 uSunDir,uSunCol,uHor,uZen,uGnd,uBnc,uFogC,uRim,uRimD,uVolC;uniform float uFogD,uSil,uFlash,uClip;uniform mat4 uSunM;uniform sampler2DShadow uSunS,uSkyS0,uSkyS1;uniform vec3 uSkyD[2],uSkyC[2];uniform mat4 uSkyM[2];uniform vec4 uGold,uPL,uVol;uniform vec3 uPLc;uniform sampler2D uDeco;
uniform vec3 cA,cB;uniform float kA,kB,kC;uniform vec4 uF,uE;uniform vec4 uDk;
#ifdef TEX
uniform sampler2D uTex;
#endif
// 4-tap rotated Vogel-disk PCF soft area shadow (creamy cinema penumbra even under turbo shadowReuse!)
float shd(sampler2DShadow S,mat4 M,vec3 P,vec3 N,float ndl){vec4 q=M*vec4(P+N*.045,1);vec3 c=q.xyz*.5+.5;if(any(lessThan(c,vec3(0)))||any(greaterThan(c,vec3(1))))return 1.;
 vec2 tx=1.35/vec2(textureSize(S,0));float ang=h21(gl_FragCoord.xy)*6.283185;float ca=cos(ang),sa=sin(ang);mat2 R=mat2(ca,-sa,sa,ca);
 float z=c.z-.00075;float s=0.;
 s+=texture(S,vec3(c.xy+R*vec2(.35,.20)*tx,z));s+=texture(S,vec3(c.xy+R*vec2(-.55,.45)*tx,z));
 s+=texture(S,vec3(c.xy+R*vec2(-.25,-.75)*tx,z));s+=texture(S,vec3(c.xy+R*vec2(.82,-.38)*tx,z));return s*.25;}
float softbox(vec3 r){vec3 L=normalize(vec3(uSunDir.x*.8,.55,uSunDir.z)),T=normalize(cross(vec3(0,1,0),L)),B=cross(L,T);float d=dot(r,L);if(d<.05)return 0.;vec2 p=vec2(dot(r,T),dot(r,B))/d;p.x+=p.y*.12;float a=smoothstep(.36,.27,abs(p.x))*smoothstep(.3,.22,abs(p.y));vec2 p2=p+vec2(1.5,.35);return a*(.7+.6*p.y)+.4*smoothstep(.13,.08,abs(p2.x))*smoothstep(.9,.6,abs(p2.y));}
// Procedural Studio/Arena HDRI IBL Environment (Rayleigh sky dome + warm brazier ring + arch contrast + sun lobe!)
vec3 env(vec3 d,float r){
 float y=d.y;float rayM=1./(max(y,.02)+.16);vec3 rayT=exp(-vec3(.24,.50,.92)*rayM*.18);
 vec3 sk=mix(uHor*(.85+.35*rayT),uZen*(.75+.55*smoothstep(.0,.8,y)),smoothstep(-.04,.75,y));
 vec3 c=mix(uGnd*.78,sk,smoothstep(-.06-r*.55,.06+r*.55,y));
 if(r<.72){float sharp=1.-r/.72;float n=fbm(d*vec3(3.2,4.8,3.2)+3.);c*=mix(1.,.32+1.45*n,sharp*.75);
  // Subtle Colosseum arch silhouette occlusion & warm torchlight bounce ring along the horizon!
  float arch=smoothstep(.02,.10,y)*smoothstep(.38,.16,y)*(.5+.5*sin(atan(d.z,d.x)*12.));
  c=mix(c,c*.32,sharp*arch*.62);
  float torchBand=exp(-pow((y-.07)/(.08+.18*r),2.))*(.5+.5*sin(atan(d.z,d.x)*8.+1.2));
  c+=uVolC*torchBand*sharp*.32;}
 float sd=sat(dot(d,uSunDir));
 c+=uSunCol*(pow(sd,mix(750.,6.,sqrt(r)))*mix(4.2,.18,sqrt(r))+pow(sd,mix(42.,3.,r))*.24);
 if(uGold.w>0.){float gx=smoothstep(.22,.05,abs(d.x))*smoothstep(-.1,.2,-d.z*uGold.w);c+=vec3(1.,.72,.32)*gx*uGold.y*.8;}
 return c;}
float ggx(float nh,float a){a*=a;float d=nh*nh*(a-1.)+1.;return a/(3.1416*d*d);}
float smithVis(float nl,float nv,float a){float a2=a*a;float l=nl*sqrt(nv*nv*(1.-a2)+a2);float v=nv*sqrt(nl*nl*(1.-a2)+a2);return .5/max(l+v,1e-4);}
struct S{vec3 a,n,e;float r,m,w,sh,f0;vec3 sss;};
vec3 light(S s,vec3 V){vec3 N=s.n,c=vec3(0);float nv=sat(dot(N,V))+1e-4;vec3 F0=mix(vec3(s.f0),s.a,s.m);vec3 dA=s.a*(1.-s.m);
 float nl=dot(N,uSunDir),wl=sat((nl+s.w)/(1.+s.w)),sh=shd(uSunS,uSunM,vP,normalize(vN),nl);
 vec3 H=normalize(uSunDir+V);float vh=sat(dot(V,H));vec3 F=F0+(1.-F0)*pow(1.-vh,5.);float a=max(s.r*s.r,.028);
 float spec=min(ggx(sat(dot(N,H)),a)*smithVis(sat(nl)+1e-4,nv,a),28.);
 c+=uSunCol*sh*(wl*mix(vec3(1),s.sss,(1.-sat(nl))*step(.001,s.w))*dA+F*spec*sat(nl)*.85);
 float ao=0.;for(int k=0;k<2;k++){float l=dot(N,uSkyD[k]);float q=k==0?shd(uSkyS0,uSkyM[0],vP,normalize(vN),l):shd(uSkyS1,uSkyM[1],vP,normalize(vN),l);float w2=sat((l+s.w)/(1.+s.w));c+=uSkyC[k]*q*w2*dA;ao+=q*.5;}
 c+=uBnc*(.5-.5*N.y)*dA*(.55+.45*ao);
 // rim / kicker
 float rk=pow(sat(1.-nv),2.5)*sat(dot(N,uRimD)*.7+.5);c+=uRim*rk*(dA+.06+s.sh*.2);
 c+=s.sh*pow(1.-nv,3.)*mix(uHor,uZen,.4)*(s.a+.05)*1.2;
 vec3 R=reflect(-V,N);vec3 Fr=F0+(max(vec3(1.-s.r),F0)-F0)*pow(1.-nv,5.);c+=env(R,s.r)*Fr*(.38+.62*ao)*mix(.72,1.18,s.m);
 if(uGold.y>0.){vec3 d=vec3(clamp(vP.x,-uGold.x,uGold.x),max(vP.y,mix(vP.y,8.,.3)),min(vP.z-2.,uGold.z))-vP;d.x*=uGold.w>0.?1.:1.;float ds=length(d)+.5;d/=ds;c+=vec3(1.,.66,.28)*uGold.y*sat(dot(N,d)*.8+.2)*(dA+s.m*.15)*14./(ds+14.);}
 if(uPL.w>0.){vec3 d=uPL.xyz-vP;float q=dot(d,d);d/=sqrt(q)+1e-3;c+=uPLc*uPL.w*(sat(dot(N,d)*.75+.25)*dA+s.m*.18*pow(sat(dot(R,d)),18.))/(1.+q*.22);}
 return c+s.e;}
// Height-stratified atmospheric fog + Mie forward sun scattering + 6-step Shadow-Sampled Volumetric God-Rays!
vec3 fog(vec3 c,float k){
 vec3 rd=vP-cameraPosition;float d=length(rd);vec3 dir=rd/max(d,1e-4);
 float hMid=mix(cameraPosition.y,vP.y,.5);
 float hFac=exp(-max(hMid-uVol.z,0.)*.038);
 float dens=(uFogD+uVol.w*hFac)*k;
 float tr=exp(-d*dens);
 float cosT=dot(dir,uSunDir);float g=uVol.y;float mie=(1.-g*g)/(4.*3.1416*pow(max(1.+g*g-2.*g*cosT,.05),1.5));
 vec3 fogCol=uFogC+uVolC*min(mie*.22,.55)*(1.-tr);
 vec3 outC=mix(fogCol,c,tr);
 if(uVol.x>.001&&d>1.5){
  float maxD=min(d,145.);float j=h21(gl_FragCoord.xy+fract(uTime*17.)*97.);float acc=0.;
  for(int i=0;i<6;i++){
   float u=(float(i)+j)/6.;vec3 sp=cameraPosition+dir*(u*maxD);
   vec4 q=uSunM*vec4(sp,1.);vec3 sc=q.xyz*.5+.5;
   float lit=1.;if(all(greaterThan(sc,vec3(0)))&&all(lessThan(sc,vec3(1))))lit=texture(uSunS,vec3(sc.xy,sc.z-.0014));
   float hW=exp(-max(sp.y-uVol.z,0.)*.028);
   acc+=lit*hW;
  }
  float shafts=(acc/6.)*smoothstep(3.,65.,maxD)*(.28+min(mie*.55,1.8))*uVol.x;
  outC+=uVolC*shafts;
 }
 return outC;}
vec2 wrap2(vec3 o,vec2 h){vec2 q=o.xz/h;if(abs(q.x)<abs(q.y))return vec2(o.x*sign(o.z),o.y);return vec2(sign(o.x)*(h.x+h.y-o.z*1.)*1.,o.y);}
float knit(vec2 u){float x=fract(u.x)-.5,b=0.;float y=u.y+abs(x)*2.1;for(int i=-1;i<=1;i++){float r=floor(y)+float(i),f=y-r-.5;float ex=(abs(x)-.25+f*.05)/.27,ey=f/.66;float d=1.-ex*ex-ey*ey;b=max(b,sqrt(max(d,0.)));}return b;}
float knitH(vec3 o){vec2 u=wrap2(o,uF.xy)*vec2(uF.z,uF.w);u.x+=.08*vn2(u*.7);float k=knit(u);if(kC>8.5){float an=atan(o.x,o.z*1.02),zz=o.z;vec2 q=vec2(length(vec2(o.x,o.z*1.02))-1.42,o.y-5.02-.22*smoothstep(.4,-1.4,zz)+.42*smoothstep(.5,1.7,zz));float nr=smoothstep(.85,.62,length(q));if(nr>0.){vec2 t=vec2(an/6.2831853*42.,atan(q.y,q.x)/6.2831853*13.);t.x+=.08*vn2(t*.7);k=mix(k,knit(t),nr);}}vec2 fl=vec2(u.x*2.-u.y*.5*sign(fract(u.x)-.5),u.y);return k+.16*vn2(fl*vec2(9.,2.5))*k;}
vec3 bumpO(vec3 n,vec3 g,float k){g-=n*dot(g,n);return normalize(n-g*k);}
#define GRAD(F,o,e) (vec3(F(o+vec3(e,0,0)),F(o+vec3(0,e,0)),F(o+vec3(0,0,e)))-F(o))/e
float hairH(vec3 o){float a=0.;vec2 c=vec2(1.15,1.75);float r=length((o.xy-c)*vec2(.95,1.25));float q=o.y>2.3?r*1.+o.z*.18+.05*sin(o.z*2.1+o.x*1.2):(abs(o.x)>1.25&&o.z>-.9?o.z*.9+o.y*.35:o.y*.9);if(o.z<-.6&&o.y<2.3)q=atan(o.x,-o.z-.2)*1.3+o.y*.08;a=vn2(vec2(q*16.,o.y*.5))*.5+vn2(vec2(q*42.,o.y*.8+3.))*.35+vn2(vec2(q*95.,1.))*.2;return a;}
float hairN(vec3 o){vec3 q=o-vec3(0.,2.1,-.1);float a=atan(q.x,q.z),l=length(q.xz);float up=smoothstep(.2,1.4,q.y);float t=mix(a*3.0,atan(q.x-.1,q.y+.4)*2.6+q.z*.9,up*.75);float r=length(q);return vn2(vec2(t*5.5,r*1.1))*.45+vn2(vec2(t*15.,r*1.6+3.))*.35+vn2(vec2(t*38.,r*2.))*.2;}
float snowH(vec3 o){return fbm(o*vec3(.5,.5,.5))*1.1+vn(o*3.1)*.16+vn(o*9.)*.05+vn(o*27.)*.022;}
float rough3(vec3 o){return fbm(o*kC);}
float sdSeg(vec2 p,vec2 a,vec2 b){vec2 d=b-a;return length(p-a-d*sat(dot(p-a,d)/dot(d,d)));}
void main(){
 if(uClip!=0.&&vO.x*uClip<0.)discard;
 if(uPass==1){
#if MAT==30
  discard;
#endif
  oC=vec4(1);return;}
 vec3 V=normalize(cameraPosition-vP);S s;s.a=cA;s.e=vec3(0);s.r=.6;s.m=0.;s.w=0.;s.sh=0.;s.f0=.04;s.sss=vec3(1);s.n=normalize(vN);vec3 o=vO,on=normalize(vON);float fk=1.;
 if(uSil>.5){float dCam=length(vP-cameraPosition);float rim=pow(1.-sat(abs(dot(normalize(vN),V))),2.2);float inv=step(1.5,uSil);float dis=sat(uSil-2.0);float isHero=smoothstep(26.,15.,dCam)*step(.35,vP.y);float burn=0.;if(dis>.005&&isHero>.2){float dn=vn(vP*1.6-vec3(uTime*2.0,0.,0.))*.65+vn(vP*4.5)*.35;float cut=dis*1.16-.05;if(dn<cut)discard;burn=smoothstep(cut+.12,cut,dn);}vec3 bgC=mix(vec3(.02),vec3(.96),inv);vec3 fgC=mix(vec3(.98),vec3(.012),inv);vec3 base=mix(bgC,fgC,isHero);vec3 edge=vec3(.08,.78,3.6)*(rim*1.65+burn*1.85)*isHero;oC=vec4(base+edge,1);return;}
#if MAT==1 // knit
 {float k=knitH(o);vec3 g=GRAD(knitH,o,.014);on=bumpO(on,g,.032);s.n=normalize(mat3(modelMatrix)*on);
  vec3 b=cA;if(uE.w>0.){vec2 q=abs(o.xy-uE.xy-vec2(0,.04*sin(o.x*4.)))-uE.zw;if(max(q.x,q.y)<0.&&o.z>0.)b=cB*(max(q.x,q.y)>-.05?.75:1.);}
  if(vC.a>.5&&vC.a<1.5&&kB>0.)b=vC.rgb;
  float v=vn(o*2.2)*.5+vn(o*7.)*.3;s.a=b*mix(.66,1.08,smoothstep(.0,.8,k))*(.78+.45*v);s.r=.95;s.sh=.55;s.w=.25;s.sss=vec3(1.1,1.,.9);s.f0=.02;}
#elif MAT==2 // hero skin with drawn face
 {s.r=.52;s.w=.35;s.sss=vec3(1.25,.72,.55);s.f0=.035;s.a=cA*(.95+.1*vn(o*1.6));
  if(kB<-.5&&vON.z>.25){vec2 q=o.xy;float ln=0.;vec3 ink=vec3(.010,.008,.010);float gw=max(0.,kC-3.);
   for(int i=0;i<2;i++){float sd=i==0?-1.:1.;float op=(i==1&&uE.w>-.5)?uE.w:uF.y;vec2 c=vec2(sd*.46+uF.x*.05,1.23);vec2 p=q-c;p.x*=sd;
    float R=.185+.035*smoothstep(.9,1.8,op);float lidY=mix(-.035,.085,op);float d=length((p-vec2(0.,-.005))*vec2(.94,1.))-R;float below=lidY-p.y;float vis=smoothstep(.004,-.004,d)*smoothstep(-.004,.004,below)*step(.04,op);
    float r=length(p-vec2(uF.x*.03*sd,0.));vec3 ir=mix(vec3(1.,.66,.16),vec3(.62,.26,.03),smoothstep(-.02,.13,p.y));ir=mix(ir,vec3(.10,.035,.01),smoothstep(R-.045,R-.01,length(p-vec2(0.,-.005))));ir*=.85+.3*vn(vec3(atan(p.y,p.x)*6.,r*3.,2.));
    float pr=mix(.066,.052,smoothstep(1.,1.8,op));float pu=r-pr;ir=mix(ir,vec3(.02,.008,.004),smoothstep(.008,-.008,pu));ir+=vec3(.95)*smoothstep(.034,.02,length(p-vec2(-.065*sd,min(.075,lidY-.045))));
    s.a=mix(s.a,ir,vis);s.e+=vis*ir*(.12+gw*vec3(2.4,1.7,.8)*smoothstep(-.02,.03,pu));
    float la=sdSeg(p,vec2(-.225,lidY-.010),vec2(.245,lidY-.002))-.034;if(op<.04)la=sdSeg(p,vec2(-.205,-.045),vec2(.215,-.045))-.034;else la=max(la,-(.0));if(op>1.2){float a2=abs(length((p-vec2(0.,-.005))*vec2(.94,1.))-R)-.024;la=mix(la,max(a2,-p.y-.02),smoothstep(1.2,1.5,op));}ln=max(ln,smoothstep(.006,-.006,la));
    float bg=abs(length((p-vec2(0.,.12))*vec2(.8,1.))-.37)-.011;bg=max(bg,p.y+.20);bg=max(bg,abs(p.x)-.13);s.a=mix(s.a,s.a*vec3(.62,.50,.50),.75*smoothstep(.010,-.010,bg)*(1.-smoothstep(.8,1.4,op)));
    float by=.40+uF.z;vec2 b1=vec2(-.23,by-uF.w),b2=vec2(.27,by+.015);float bt=clamp(dot(p-b1,b2-b1)/dot(b2-b1,b2-b1),0.,1.);float br=length(p-b1-(b2-b1)*bt)-mix(.060,.030,bt);ln=max(ln,smoothstep(.006,-.006,br));}
   {vec2 p=q-vec2(.76,.70);float a=.42;p=mat2(cos(a),sin(a),-sin(a),cos(a))*p;vec2 w=abs(p)-vec2(.20,.045);float pl=length(max(w,0.))+min(max(w.x,w.y),0.)-.038;vec3 pc=vec3(.80,.60,.40)*(.93+.1*vn(o*40.));float pad=max(abs(p.x)-.085,abs(p.y)-.083);pc=mix(pc,vec3(.88,.80,.66),smoothstep(.006,-.006,pad));vec2 ho=fract(p*22.)-.5;pc*=1.-.35*smoothstep(.2,.1,length(ho))*step(.10,abs(p.x));s.a=mix(s.a,s.a*.45,smoothstep(.030,.0,pl)*.6);s.a=mix(s.a,pc,smoothstep(.005,-.005,pl));s.r=mix(s.r,.8,smoothstep(.005,-.005,pl));}
   vec2 m=q-vec2(-.03,.53);float mo=uE.x;float cv=.02*m.x+uE.y*m.x*m.x*2.;float li=max(abs(m.y-cv)-.024,abs(m.x)-.20);
   if(mo>.02){float w=.1+.05*uE.z;float el=length((m-vec2(0,-.02*mo))/vec2(w,.03+.09*mo));vec3 mc=mix(vec3(.02,.004,.004),vec3(.3,.04,.03),smoothstep(-.02,-.09*mo-.02,m.y));s.a=mix(s.a,mc,smoothstep(1.03,.97,el));li=min(li,abs(el-1.)*w-.012);}
   ln=max(ln,smoothstep(.005,-.005,li));s.a=mix(s.a,ink,ln);}
  else if(kB>2.5&&vON.z>.25){vec2 q=o.xy;float ln=0.;vec3 ink=vec3(.016,.008,.007); // soup girl: tall shiny eyes, lashes, freckles, warm cheeks
   for(int i=0;i<2;i++){float sd=i==0?-1.:1.;float op=uF.y;vec2 p=q-vec2(sd*.40+uF.x*.07,1.26);p.x*=sd;float hh=max(.02,.23*op);float d=(length(p/vec2(.135,hh))-1.)*(op<.2?.02:.13);ln=max(ln,smoothstep(.006,-.006,d)); if(op>.25){float hl=length(p-vec2(-.045*sd,.09*op))-.042;s.e+=vec3(.75)*smoothstep(.008,-.008,hl)*step(d,0.);float h2=length(p-vec2(.045*sd,-.09*op))-.022;s.e+=vec3(.35)*smoothstep(.008,-.008,h2)*step(d,0.);}
    float ls=min(sdSeg(p,vec2(.10,hh*.72),vec2(.225,hh*.72+.075)),sdSeg(p,vec2(.12,hh*.42),vec2(.245,hh*.42+.03)))-.019;ln=max(ln,smoothstep(.006,-.006,ls));
    vec2 b=q-vec2(sd*.42+uF.x*.05,1.70+uF.z);b.x*=sd;float br=sdSeg(b,vec2(-.15,-uF.w),vec2(.15,.0))-.026;s.a=mix(s.a,vec3(.26,.075,.02),smoothstep(.006,-.006,br));
    vec2 k=q-vec2(sd*.70,.86);s.a=mix(s.a,s.a*vec3(1.12,.55,.50),.65*smoothstep(.26,.05,length(k*vec2(.9,1.2))));for(int j=0;j<4;j++){float fj=float(j);vec2 fp=vec2(sd*(.50+.13*fj),.98-.075*mod(fj*1.7,2.));s.a=mix(s.a,s.a*vec3(.62,.42,.34),smoothstep(.032,.020,length(q-fp)));}}
   {float ns=sdSeg(q,vec2(-.035,1.00),vec2(.05,.985))-.016;s.a=mix(s.a,s.a*vec3(.6,.42,.38),smoothstep(.008,-.008,ns));}
   vec2 m=q-vec2(uF.x*.05,.66);float cv=uE.y*(m.x*m.x-.05);float hw=.21*uE.z,mo=uE.x;float li=max(abs(m.y-cv)-.024,abs(m.x)-hw);
   if(mo>.02){float el=length((m-vec2(0.,-.05*mo))/vec2(hw*.85,.03+.15*mo));vec3 mc=mix(vec3(.05,.006,.008),vec3(.55,.09,.08),smoothstep(-.03,-.14*mo,m.y));s.a=mix(s.a,mc,smoothstep(1.03,.97,el));s.a=mix(s.a,vec3(.82,.79,.74),smoothstep(1.,.95,el)*smoothstep(-.005,.012,m.y-.045*mo+.0));li=abs(el-1.)*hw*.8-.014;}
   ln=max(ln,smoothstep(.006,-.006,li));s.a=mix(s.a,ink,ln);s.e*=1.-.0*ln;}
  else if(kA>.5&&kB<.5&&vON.z>.25){vec2 q=o.xy;float ln=0.;vec3 ink=vec3(.012,.008,.008);
   for(int i=0;i<2;i++){float sd=i==0?-1.:1.;vec2 c=vec2(sd*.425+uF.x*.05,1.25);vec2 p=q-c;p.x*=sd;float op=(i==1&&uE.w>-.5)?uE.w:uF.y; // p.x>0 = outer
    float lidY=mix(-.02,.085,op)+uF.x*0.;float d=length(p-vec2(-.01,-.005))-.175;float below=lidY-p.y;float vis=smoothstep(.004,-.004,d)*smoothstep(-.004,.004,below)*step(.04,op);
    vec3 ir=mix(vec3(.72,.75,.82),vec3(.13,.18,.4),smoothstep(.02,.15,length(p-vec2(0,-.05))));ir=mix(ir,vec3(.02,.03,.16),smoothstep(.15,.175,length(p-vec2(-.01,-.005))));
    float pu=length((p-vec2(uF.x*.03*sd,lidY-.02-.03*op))*vec2(1.,1.))-.045;ir=mix(ir,vec3(.01,.012,.05),smoothstep(.008,-.008,pu));ir+=vec3(.9)*smoothstep(.03,.018,length(p-vec2(-.06*sd,lidY-.06)));
    s.a=mix(s.a,ir,vis);s.e+=vis*ir*.14;
    float la=sdSeg(p,vec2(-.225,lidY-.012),vec2(.235,lidY+.012))-.026;if(op<.04)la=sdSeg(p,vec2(-.2,-.025),vec2(.21,-.02))-.032;ln=max(ln,smoothstep(.006,-.006,la));
    float by=mix(.45,.36,op)+uF.z;float br=min(sdSeg(p,vec2(-.21,by-.005-uF.w),vec2(.03,by+.03)),sdSeg(p,vec2(.03,by+.03),vec2(.23,by+.012)))-.043;ln=max(ln,smoothstep(.006,-.006,br));}
   vec2 m=q-vec2(-.03,.565);float mo=uE.x;float cv=.035*m.x*2.+uE.y*m.x*m.x*2.;float li=max(abs(m.y-cv)-.022,abs(m.x)-.225);
   if(mo>.02){float w=.1+.05*uE.z;float el=length((m-vec2(0,-.02*mo))/vec2(w,.03+.09*mo));vec3 mc=mix(vec3(.02,.004,.004),vec3(.3,.04,.03),smoothstep(-.02,-.09*mo-.02,m.y));s.a=mix(s.a,mc,smoothstep(1.03,.97,el));li=min(li,abs(el-1.)*w-.012);}
   ln=max(ln,smoothstep(.005,-.005,li));s.a=mix(s.a,ink,ln);}
  else if(kB>.5&&kB<1.5&&vON.z>.25){vec2 q=o.xy;float ln=0.;vec3 ink=vec3(.008,.006,.006); // side kid: two dots, flat mouth with end ticks
   for(int i=0;i<2;i++){float sd=i==0?-1.:1.;float op=uF.y;vec2 p=q-vec2(sd*.215+uF.x*.07,1.68);float d=(length(p/vec2(.145,max(.022,.17*op)))-1.)*(op<.2?.02:.12);ln=max(ln,smoothstep(.006,-.006,d));
    vec2 b=q-vec2(sd*.235+uF.x*.05,1.915+uF.z);b.x*=sd;float w=.037*sqrt(max(0.,1.-pow(b.x/.19,2.)));ln=max(ln,smoothstep(.006,-.006,abs(b.y-uF.w*b.x+.4*b.x*b.x)-w)*step(abs(b.x),.19));
    ln=max(ln,.0);}
   vec2 m=q-vec2(uF.x*.05,.77);float cv=uE.y*(m.x*m.x-.09);float hw=.44*uE.z,mo=uE.x;float li=max(abs(m.y-cv)-.034,abs(m.x)-hw);li=min(li,max(abs(abs(m.x)-hw+.025)-.03,abs(m.y-cv-.045)-.06));
   if(mo>.02){float h=(.07+.24*mo)*sqrt(max(0.,1.-pow(m.x/hw,2.)));li=min(li,max(abs(m.x)-hw,max(m.y-cv-.03-h*.35,-(m.y-cv)-h)));}
   ln=max(ln,smoothstep(.006,-.006,li));s.a=mix(s.a,ink,ln);}
  else if(kB>1.5&&kB<2.5&&vON.z>.2){vec2 q=o.xy;for(int i=0;i<2;i++){float sd=i==0?-1.:1.;vec2 p=(q-vec2(sd*.53,1.36))*1.12;float wd=i==0?uE.z:uE.w;p.x*=sd;float op=i==0?uF.y:uF.z;float sl=uF.w;
     float d=pow(pow(abs(p.x)/(.41+.045*wd),2.7)+pow(abs(p.y-.05*wd)/(.36+.13*wd),2.7),1./2.7)-1.;d*=.36;float lid=p.y-(mix(-.36,.42+.16*wd,op)+sl*p.x);float e=max(d,lid);
     vec3 c=vec3(.66,.62,.55)*(.75+.25*smoothstep(.42,-.1,p.y));vec2 k=p-vec2(uE.x*sd,uE.y);float r=length(k);float ir=.228-.06*wd;vec3 y=mix(vec3(1.,.42,.035),vec3(.75,.24,.01),smoothstep(-.05,.16,k.y));c=mix(c,vec3(.12,.05,.01),smoothstep(ir+.03,ir+.015,r));c=mix(c,y,smoothstep(ir+.005,ir-.01,r));c=mix(c,vec3(.01),smoothstep(ir*.55+.01,ir*.55-.01,r));c=mix(c,vec3(1.6),smoothstep(.066,.05,length(k-vec2(-.078*sd,.075))));c*=mix(.45,1.,smoothstep(.0,-.12,lid));
     float ol=smoothstep(.065,.05,e);s.a=mix(s.a,vec3(.01,.006,.006),ol*step(.03,op));s.a=mix(s.a,c,smoothstep(.006,-.006,e));s.e+=c*.16*smoothstep(.006,-.006,e);if(e<0.)s.r=.12;}float ml=max(abs(q.y-.53+.05*q.x*q.x)-.026,abs(q.x)-.66);s.a=mix(s.a,vec3(.012,.006,.006),smoothstep(.006,-.006,ml));}
 }
#elif MAT==3 // sculpted hair
 {vec3 g=kA>.5?GRAD(hairN,o,.012):GRAD(hairH,o,.012);on=bumpO(on,g,kA>.5?.05:.02);s.n=normalize(mat3(modelMatrix)*on);float h=kA>.5?hairN(o):hairH(o);s.a=mix(cA*.62,cA*vec3(2.5,1.95,1.6),pow(clamp(h,0.,1.),2.2));if(vC.a>.05)s.a=mix(s.a,vec3(.60,.53,.43)*(.55+.75*h),vC.a);s.r=.42;s.f0=.06;s.w=.15;s.sh=.25;}
#elif MAT==4 // dark armour, silver trim, engraved deco
 {vec4 dk=vec4(0);vec2 e2=vec2(0);if(uDk.x>0.){vec2 q=uDk.w>.5?wrap2(o,vec2(1)):vec2(o.x,o.y);q=(q-uDk.yz)*uDk.x;dk=texture(uDeco,q);e2=vec2(texture(uDeco,q+vec2(.004,0)).r-dk.r,texture(uDeco,q+vec2(0,.004)).r-dk.r)*3.;}
  float mk=dk.r*step(vC.a,1.5)*step(.5,uDk.x*20.);if(uDk.w<.5&&vON.z<.1)mk=0.;
  float n=fbm(o*1.7+3.),n2=vn(o*22.);vec3 sil=vec3(.42,.46,.52);
  bool tr=vC.a>1.5&&vC.a<2.5;s.a=tr?vC.rgb*1.15:mix(vec3(.04,.045,.058),vec3(.15,.16,.185),smoothstep(.42,.75,n));s.m=.92;s.r=tr?.3+.2*n2:.34+.3*n;
  if(tr){vec3 g=GRAD(rough3,o,.02);on=bumpO(on,g,.02);} else on=bumpO(on,GRAD(rough3,o,.05),.03);
  if(vC.a>2.5){s.m=0.;s.r=.9;s.a=vec3(.018,.02,.026);}
  s.a=mix(s.a,sil,mk);s.r=mix(s.r,.32,mk);on=normalize(on-vec3(e2,0)*mk*.4);
  s.n=normalize(mat3(modelMatrix)*on);
  if(kB>0.){float sn=smoothstep(.62,.8,normalize(vN).y+(fbm(o*3.3)-.5)*.9)*step(kB,vO.y);s.a=mix(s.a,vec3(.86,.9,.95),sn);s.m*=1.-sn;s.r=mix(s.r,.8,sn);}
 }
#elif MAT==5 // gold
 s.a=cA;s.m=1.;s.r=kA;on=bumpO(on,GRAD(rough3,o,.03),.012);s.n=normalize(mat3(modelMatrix)*on);
#elif MAT==6 // snow
 {vec3 q=vP;vec3 n=normalize(vN);vec3 g=GRAD(snowH,q,.04);n=normalize(n-(g-n*dot(g,n))*kA);s.n=n;float ck=smoothstep(.2,.9,snowH(q));s.a=mix(vec3(.5,.55,.63),vec3(.66,.69,.73),ck);s.r=.75;s.w=.3;s.sss=vec3(.75,.88,1.1);
  vec3 c=floor(vP*26.);vec3 h=h33(c);float gl=step(.992,h.x)*pow(sat(dot(normalize(h.yzx-.5+n*.8),normalize(V+uSunDir))),60.);s.e+=uSunCol*gl*1.3*sat(dot(n,uSunDir)*3.);
#ifdef GROUND
  if(vC.a>0.){float d=vC.a;vec3 rk=mix(vec3(.05,.028,.012),vec3(.24,.14,.05),fbm(vP*vec3(.9,.35,.9)));float ed=exp(-d*.16);s.a=mix(rk,vec3(.8),smoothstep(1.0,.15,d+vn(vP*1.4)*1.1));s.e+=vec3(1.,.6,.2)*uGapP.w*(ed*(.1+1.5*pow(fbm(vP*vec3(.5,.12,.5)),2.))+.06)*1.5;}
#endif
 }
#elif MAT==7 // strands
 {vec3 T=normalize(vN),R=normalize(vON);vec3 pn=normalize(V-T*dot(V,T));s.n=normalize(mix(pn,R,.62));float ro=mix(.6,1.08,smoothstep(0.,.7,vS));s.a=vC.rgb*ro*vC.a;s.r=.55;s.w=.55;s.sss=vec3(1);float tl=dot(T,uSunDir);float sp=pow(sqrt(sat(1.-pow(dot(T,normalize(uSunDir+V)),2.))),70.);s.e+=uSunCol*sp*.05*vC.a*(s.a+.1)*shd(uSunS,uSunM,vP,vec3(0),1.);s.f0=.02;}
#elif MAT==8 // king skin
 {float n=fbm(o*3.);vec3 b=vec3(.6,.52,.49);b=mix(b,vec3(.42,.36,.42),smoothstep(.5,.12,length((vec2(abs(o.x)-.42,o.y-1.55))*vec2(1.,1.3)))*.8);b=mix(b,vec3(.62,.27,.23),smoothstep(.5,.05,length((o-vec3(0,1.1,1.45))*vec3(1.,1.,.7)))*.6);b=mix(b,vec3(.62,.38,.35),smoothstep(.4,0.,length(vec3(abs(o.x)-.58,o.y-1.12,(o.z-.8)*.6)))*.4);
  float sp=smoothstep(.66,.74,vn(o*5.2+9.))*smoothstep(1.9,2.3,o.y);b=mix(b,vec3(.36,.22,.15),sp*.55);b*=.8+.4*n;on=bumpO(on,GRAD(rough3,o,.02),.022);s.n=normalize(mat3(modelMatrix)*on);s.a=b;s.r=.48;s.w=.35;s.sss=vec3(1.3,.6,.5);
  if(kB>0.){float sn=smoothstep(.55,.72,normalize(vN).y+(fbm(o*2.7+2.)-.5)*.5)*step(2.55,o.y);s.a=mix(s.a,vec3(.88,.92,.96),sn);}}
#elif MAT==9 // plain / plastic: cA color, kA rough, kB wrap, kC noise scale
 on=bumpO(on,GRAD(rough3,o,.03),.02);s.n=normalize(mat3(modelMatrix)*on);s.a=cA*(.8+.4*fbm(o*3.));if(vC.a>.5&&vC.a<1.5&&kC>0.)s.a=vC.rgb*(.8+.4*fbm(o*3.));else if(kB<0.)s.a=vC.rgb*(.75+.5*fbm(o*3.));s.r=kA;s.w=max(kB,0.);
#elif MAT==10 // emissive
 oC=vec4(cA*kA,1);return;
#elif MAT==11 // king eye
 {vec3 q=normalize(o);float r=length(q.xy-uF.xy);vec3 ir=mix(vec3(.25,.5,.62),vec3(.55,.75,.82),fbm(vec3(atan(q.y-uF.y,q.x-uF.x)*3.,r*4.,1.)));ir*=.65+.6*smoothstep(.1,.38,r);s.a=mix(vec3(.78,.74,.74),ir,smoothstep(.42,.38,r));s.a=mix(s.a,vec3(.04,.07,.1),smoothstep(.045,.0,abs(r-.4)));s.a=mix(s.a,vec3(.004),smoothstep(.16,.13,r));s.r=.08;s.f0=.05;s.e+=vec3(1.4)*smoothstep(.09,.06,length(q.xy-uF.xy-vec2(.12,.14)));}
#elif MAT==12 // ice
 {on=bumpO(on,GRAD(rough3,o,.03),.05);s.n=normalize(mat3(modelMatrix)*on);float f=pow(1.-sat(dot(s.n,V)),2.);float n=fbm(o*vec3(4.,2.,4.));s.a=mix(vec3(.3,.38,.48),vec3(.75,.84,.93),smoothstep(.3,.75,n));s.e=env(refract(-V,s.n,.8),.2)*vec3(.4,.5,.6)*(1.-f)*.6;s.r=.12;s.f0=.08;s.w=.6;}
#elif MAT==13 // knight eyes disc: o.xy
 {vec2 q=vec2(abs(o.x),o.y);float d;if(kA<.5){d=length((q-vec2(.36,0))/vec2(.21,.27))-1.;d*=.2;float br=q.y-(.24-.45*(q.x-.36)*kB);d=max(d,br*kB);}else{vec2 p=q-vec2(.41,-.02);p=vec2(p.x*.97+p.y*.24,p.y*.97-p.x*.24);float x=p.x/.29,w=.085*sqrt(max(0.,1.-x*x));d=abs(p.y-.15+.3*x*x)/sqrt(1.+4.3*x*x)-w;if(abs(x)>1.)d=max(d,(abs(x)-1.)*.29);}
  float g=smoothstep(.015,-.015,d);oC=vec4(vec3(.004,.005,.008)+vec3(1.,.98,.93)*(g*4.5+.35*exp(-max(d,0.)*(kA<.5?14.:30.))),1);return;}
#elif MAT==14 // cape cloth
 {if(dot(s.n,V)<0.)s.n=-s.n;s.a=cA*(.8+.4*vn(o*vec3(9.,1.4,9.)));s.r=.8;s.w=.4;s.sh=.4;}
#elif MAT==15 // mountain
 {vec3 n=normalize(vN);float f=fbm(vP*vec3(.016,.03,.016))+.4*fbm(vP*vec3(.05,.11,.05));float sl=n.y;float rk=smoothstep(.62,.9,f+(.8-sl)*.12)*.7;vec3 g=GRAD(snowH,(vP*.16),.06);n=normalize(mix(n,vec3(0,.8,.6),.45)-(g-n*dot(g,n))*.25);s.n=n;s.a=mix(vec3(.6,.66,.74),vec3(.06,.075,.1),rk);s.r=.9;s.w=.5;}
#elif MAT==16 // scarf tail, uv in vC.xy: x across y along
 {if(dot(s.n,V)<0.)s.n=-s.n;vec2 q=vC.xy;float e=min(q.x,1.-q.x);float y=smoothstep(.17,.15,e)+step(.93,q.y)+step(.0,q.y-.74)*step(q.y,.8);float th=.5+.5*sin((q.y*46.+q.x*3.)*3.1);s.a=mix(vec3(.8,.018,.016),vec3(1.,.55,.03),sat(y))*(.6+.5*th);s.r=.85;s.w=.35;s.sh=.4;s.sss=vec3(1.2,.8,.7);}
#elif MAT==17 // void with stars (world xy tiled)
 {if(uF.w>0.&&vP.y<uF.y+abs(vP.x)*uF.z)discard;vec2 p=vP.xy;vec3 c=mix(vec3(.0025,.003,.009),vec3(.018,.012,.034),fbm(vec3(p*.02,uTime*.02)));for(int k=0;k<3;k++){float sc=kA*(k==0?1.:k==1?.45:.2);vec2 q=p*sc+float(k)*17.+vec2(0,uTime*uF.x*sc);vec2 i=floor(q),f=fract(q)-.5;vec2 h=vec2(h21(i),h21(i+7.7));vec2 of=(h-.5)*.8;float r=length(f-of);float z=step(k==2?.8:.62,h21(i+3.3));c+=z*vec3(1.,.97,.9)*smoothstep(k==2?.055:.07,.0,r)*(k==2?14.:5.*h.y+1.);}oC=vec4(c,1);return;}
#elif MAT==18 // gold cut face: glow, streaks
 {if(uF.w>0.&&vP.y<uF.y+abs(vP.x)*uF.z)discard;float n=fbm(vec3(vP.z*.35,vP.y*.09,vP.x*.3)+3.),m=vn(vP*vec3(.7,.35,.7));vec3 c=mix(vec3(.3,.13,.025),vec3(1.,.66,.26),smoothstep(.28,.68,n));c*=.55+1.3*n*n+.5*m;c=mix(c,vec3(1.,.86,.6)*2.6,vC.x);oC=vec4(c*kA,1);return;}
#elif MAT==19 // sky dome
 {vec3 d=normalize(vO);vec3 c=mix(uHor,uZen,smoothstep(-.05,.75,d.y));vec2 p=d.xz/(max(d.y,.02)+.22);float n=fbm2(p*uF.x+uF.yz+uTime*.01),n2=fbm2(p*uF.x*2.7+n*1.5+4.);float cl=smoothstep(.36,.72,n*.65+n2*.4);vec3 cc=mix(cA,cB,smoothstep(.35,.75,n2+.12*d.y));c=mix(c,cc,cl*uF.w);c+=uSunCol*.18*pow(sat(dot(d,uSunDir)),6.)*kB;oC=vec4(c,1);return;}
#elif MAT==20 // soft particle: vS unused, vC.xy = quad uv
 {float r=length(vC.xy);if(r>1.)discard;float a=pow(1.-r,kA)*vC.a;oC=vec4(cA*a*kB,a*kC);return;}
#elif MAT==21 // textured lit (moon, earth...) handled per def
 MATCODE
#elif MAT==23 // toy parts by vertex flag: 1 cloth 2 gold 3 leather 4 enamel 5 skin
 {float f=vC.a;vec3 c=vC.rgb;float n=fbm(o*1.6+2.);if(kA>.5&&f>3.5&&f<4.5&&max(c.r,max(c.g,c.b))<.1)c=cA;if(kB>.5&&o.z>.25&&o.y>3.2){float v=(o.y-3.45)*.42-abs(o.x);c=vec3(.6,.56,.47);f=1.;if(v>-.2)c=vec3(.75,.7,.6);if(v>-.17&&v<-.13)c*=.35;if(v>-.05)c=vec3(.12,.07,.05);if(v>0.){c=vec3(.34,.105,.042);f=5.;}}if(f<1.5){s.a=c*(.72+.5*n)*(.93+.14*vn(o*vec3(55.,55.,55.)));s.r=.92;s.w=.35;s.sh=.35;on=bumpO(on,GRAD(rough3,o,.05),.05);}
  else if(f<2.5){float sc=vn(o*22.);s.a=c*vec3(1.12,.95,.62)*(.90+.20*sc);s.m=.92;s.r=.22+.18*vn(o*7.)+.12*smoothstep(.72,.92,vn(o*vec3(36.,6.,36.)));s.w=.16;{vec3 n0=normalize(mat3(modelMatrix)*on);s.e=vec3(1.,.55,.1)*(softbox(reflect(-V,n0))*.32+.06);}on=bumpO(on,GRAD(rough3,o,.05),.010);}
  else if(f<3.5){float wr=vn(o*14.);s.a=c*(.42+.4*n);s.r=.34+.28*wr;s.w=.15;on=bumpO(on,GRAD(rough3,o,.03),.04);}
  else if(f<4.5){float wr=vn(o*18.);s.a=c*.95;s.r=.16+.14*wr;s.f0=.07;{vec3 n0=normalize(mat3(modelMatrix)*on);s.e=vec3(.62,.6,.66)*softbox(reflect(-V,n0))*.35;}}
  else{s.a=c*(.92+.16*vn(o*1.6));s.r=.5;s.w=.35;s.sss=vec3(1.25,.72,.55);}
  s.n=normalize(mat3(modelMatrix)*on);}
#elif MAT==24 // red beard: combed streaks
 {float q=kA>.5?(o.y+.42*pow(max(0.,o.x),2.2))*13.+o.z*3.:o.x*11.+.5*sin(o.y*2.);float l=kA>.5?o.x*1.3:o.y*.7;float h=vn2(vec2(q*1.6,l))*.5+vn2(vec2(q*4.3,l*1.3))*.5;s.a=cA*(.55+.75*h*h+.25*h);s.r=.55;s.f0=.03;s.w=.3;s.sh=.15;if(vC.a>1.5){s.a=vC.rgb*vec3(1.12,.95,.62);s.m=.9;s.r=.3;vec3 n0=normalize(mat3(modelMatrix)*on);s.e=vec3(1.,.55,.1)*(softbox(reflect(-V,n0))*.42+.12);}}
#elif MAT==25 // open mouth disc: o.xy in -1..1 ; kA = open, kB = smile
 {vec2 q=o.xy*(1.+.25*abs(kB));q.y-=kB*(q.x*q.x*.9-.30);float up=.75-.25*q.x*q.x;float e=q.y>0.?q.y-up*sqrt(max(0.,1.-q.x*q.x)):-(q.y)-sqrt(max(0.,1.-q.x*q.x))*.95;if(e>0.||abs(q.x)>1.)discard;vec3 c=mix(vec3(.02,.002,.003),vec3(.1,.006,.008),smoothstep(-1.,.4,q.y));float te=up*sqrt(1.-q.x*q.x)-.42;c=mix(c,vec3(.6,.58,.55),smoothstep(te-.02,te+.02,q.y));float to=-.28-.0*q.x;c=mix(c,vec3(.62,.11,.12),smoothstep(to+.03,to-.03,q.y+.35*q.x*q.x)*step(e,-.05));float lo=smoothstep(-.2,-.12,e)*smoothstep(-.45,-.6,q.y)*smoothstep(.7,.5,abs(q.x))*.7;c=mix(c,vec3(.5,.48,.45),lo);c*=smoothstep(.0,-.05,e);s.a=c;s.e=c*.1;s.r=.35;}
#elif MAT==26 // steel blade with cracks of light: kA = crack front along y, kB = glow
 {float wv=1.;vec2 q=o.xy;float hw=.8*smoothstep(10.4,7.,o.y)+.02;float ed=abs(q.x)/hw;float n=fbm(o*vec3(3.,.7,3.));float sc=.05*sin(o.y*9.)*0.;vec3 c=mix(vec3(.075,.08,.1),vec3(.19,.2,.235),smoothstep(.6,.68,ed+sc));c=mix(c,vec3(.012,.014,.02),smoothstep(.27,.22,ed)*step(o.y,8.6));c=mix(c,vec3(.5,.3,.06),smoothstep(.03,.005,abs(ed-.27))*step(o.y,8.7));c=mix(c,vec3(.4),smoothstep(.03,.0,abs(ed-.64))*.5);s.a=c*(.42+.4*n);s.m=.35;s.r=.34+.2*n;s.e=c*vec3(.2,.21,.25);
  if(kB>0.){float b=9.,b2=9.;vec2 p=q*vec2(2.2,1.5)+.12*vec2(sin(q.y*9.),sin(q.x*11.));vec2 ip=floor(p);for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){vec2 g=ip+vec2(i,j);vec2 r=g+vec2(h21(g),h21(g+5.3))-p;float d=length(r);if(d<b){b2=b;b=d;}else if(d<b2)b2=d;}float w=b2-b;float on2=smoothstep(kA-.35,kA,o.y+.7*(h21(ip)-.5));s.e+=vec3(1.,.97,.92)*kB*on2*(smoothstep(.12,.035,w)*2.6+exp(-w*9.)*.28+.04);}}
#elif MAT==30
 MATCODE
#endif
 if(kC<-5.){oC=vec4(s.a,1);return;}
 vec3 c=light(s,V);
#ifdef FOGK
 fk=FOGK;
#endif
 oC=vec4(fog(c,fk),1);}`;
const own=()=>({cA:{value:V3(1,1,1)},cB:{value:V3(1,1,1)},kA:{value:0},kB:{value:0},kC:{value:3},uF:{value:new THREE.Vector4()},uE:{value:new THREE.Vector4()},uDk:{value:new THREE.Vector4()},uWind:{value:V3()},uJaw:{value:0},uClip:{value:0},uTex:{value:null}});
u("uFoot",Array.from({length:24},()=>new THREE.Vector4()));u("uHill",1);
export function mat(M,o={}){const U={...G,...own()};const sR=(c)=>typeof c==="string"?(()=>{const k=new THREE.Color(c);return V3(k.r,k.g,k.b)})():V3(...c);
 for(const k of["cA","cB"])if(o[k])U[k].value=sR(o[k]);for(const k of["kA","kB","kC"])if(o[k]!==undefined)U[k].value=o[k];for(const k of["uF","uE","uDk"])if(o[k])U[k].value.set(...o[k]);if(o.tex)U.uTex.value=o.tex;
 const D={MAT:M};if(o.vc)D.VC="";if(o.inst)D.INST="";if(o.strand)D.STRAND="";if(o.ground)D.GROUND="";if(o.tex)D.TEX="";if(o.fogk!==undefined)D.FOGK=o.fogk.toFixed(4);
 let vs=VS,fs=FS;if(o.vdef){vs=vs.replace("#ifdef VDEF\nVDEF\n#endif",o.vdef).replace("#ifdef VDEF\n deform","#if 1\n deform")}fs=fs.split(" MATCODE").join(o.code?" "+o.code:" ;");if(o.pre)fs=fs.replace("void main(){",o.pre+"\nvoid main(){");
 const m=new THREE.RawShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:vs,fragmentShader:fs,uniforms:U,defines:D,side:o.front?THREE.FrontSide:THREE.DoubleSide,transparent:!!o.blend,depthWrite:!o.blend});
 if(o.blend){m.blending=THREE.CustomBlending;m.blendSrc=THREE.OneFactor;m.blendDst=THREE.OneMinusSrcAlphaFactor;}m.U=U;return m}
// ---- loading baked parts
const cache={};export async function load(names){await Promise.all(names.map(async n=>{const b=await(await fetch(`/mesh/${n}`)).arrayBuffer(),[v,t,c]=new Uint32Array(b,0,4);let q=16;const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.BufferAttribute(new Float32Array(b,q,v*3),3));q+=v*12;g.setAttribute("normal",new THREE.BufferAttribute(new Float32Array(b,q,v*3),3));q+=v*12;const C=c?new Float32Array(b,q,v*4):new Float32Array(v*4);if(c)q+=v*16;g.setAttribute("col",new THREE.BufferAttribute(C,4));g.setIndex(new THREE.BufferAttribute(new Uint32Array(b,q,t),1));cache[n]=g}))}
export const geo=n=>cache[n]??(()=>{throw Error("no part "+n)})();
export const M=(g,m,p,parent,o={})=>{const x=new THREE.Mesh(typeof g==="string"?geo(g):g,m);x.frustumCulled=false;if(p)x.position.set(...p);if(o.s)Array.isArray(o.s)?x.scale.set(...o.s):x.scale.setScalar(o.s);if(o.r)x.rotation.set(...o.r);if(o.noCast)x.layers.set(1);if(o.order)x.renderOrder=o.order;parent?.add(x);return x};
export const grp=(p,parent)=>{const g=new THREE.Group();if(p)g.position.set(...p);parent?.add(g);return g};
let seed=1;export const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};export const reseed=s=>seed=s;
export function strands(n,fn,m,parent,seg=5){const P=[],I=[];for(let i=0;i<=seg;i++){P.push(-.5,i/seg,0,.5,i/seg,0);if(i<seg){const a=i*2;I.push(a,a+1,a+2,a+1,a+3,a+2)}}const g=new THREE.InstancedBufferGeometry();g.setAttribute("position",new THREE.BufferAttribute(new Float32Array(P),3));g.setIndex(I);const A={rP:new Float32Array(n*3),rD:new Float32Array(n*3),rB:new Float32Array(n*3),rV:new Float32Array(n*4),rC:new Float32Array(n*3)};let k=0,tries=0;while(k<n&&tries++<n*20){const s=fn(k/n);if(!s)continue;const d=s.d,l=Math.hypot(...d)||1;A.rP.set(s.p,k*3);A.rD.set(d.map(v=>v/l),k*3);A.rB.set(s.b??[0,-.2,0],k*3);A.rV.set([s.l,s.w,s.s??(.75+.5*rnd()),rnd()],k*4);A.rC.set(s.c,k*3);k++}
 for(const a in A)g.setAttribute(a,new THREE.InstancedBufferAttribute(A[a],a==="rV"?4:3));g.instanceCount=k;return M(g,m,null,parent)}
export const instGeo=(g,n,data)=>{const q=new THREE.InstancedBufferGeometry();q.index=g.index;for(const a in g.attributes)q.setAttribute(a,g.attributes[a]);for(const a of["i0","i1","i2","i3"])q.setAttribute(a,new THREE.InstancedBufferAttribute(new Float32Array(n*4),4));q.instanceCount=n;q.setM=(i,m,ex)=>{const e=m.elements;for(let r=0;r<3;r++)q.attributes["i"+r].array.set([e[r],e[4+r],e[8+r],e[12+r]],i*4);if(ex)q.attributes.i3.array.set(ex,i*4)};q.done=()=>{for(const a of["i0","i1","i2","i3"])q.attributes[a].needsUpdate=true};return q};
// ---- renderer
export class Film{constructor(W,H,opts={}){this.W=W;this.H=H;this.shadowReuse=!!opts.shadowReuse;const sunRes=opts.sunRes??4096,skyRes=opts.skyRes??1536;const c=document.createElement("canvas");document.body.append(c);const r=this.r=new THREE.WebGLRenderer({canvas:c,antialias:false,preserveDrawingBuffer:true,powerPreference:"high-performance"});r.setPixelRatio(1);r.setSize(W,H);r.autoClear=true;r.outputColorSpace=THREE.LinearSRGBColorSpace;r.toneMapping=THREE.NoToneMapping;r.sortObjects=true;const gl=r.getContext();gl.getExtension("EXT_color_buffer_float");gl.getExtension("EXT_float_blend");gl.getExtension("OES_texture_float_linear");
  const rt=(w,h,t,d)=>new THREE.WebGLRenderTarget(w,h,{type:t,depthBuffer:!!d,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,colorSpace:THREE.NoColorSpace,generateMipmaps:false});this.main=rt(W,H,THREE.HalfFloatType,1);this.acc=rt(W,H,THREE.FloatType);
  const sh=n=>{const t=new THREE.WebGLRenderTarget(n,n,{depthBuffer:true,type:THREE.UnsignedByteType});t.depthTexture=new THREE.DepthTexture(n,n,THREE.UnsignedIntType);t.depthTexture.compareFunction=THREE.LessEqualCompare;t.depthTexture.minFilter=t.depthTexture.magFilter=THREE.LinearFilter;return t};this.sun=sh(sunRes);this.sky=[sh(skyRes),sh(skyRes)];
  this.oc=new THREE.OrthographicCamera(-1,1,1,-1,0,1);this.cam=new THREE.PerspectiveCamera(35,W/H,.1,4000);this.cam.layers.enable(1);
  this.fsq=new THREE.Mesh(new THREE.PlaneGeometry(2,2),null);this.fs=new THREE.Scene();this.fs.add(this.fsq);this.fc=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
  const pm=(f,un,bl)=>new THREE.RawShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:"in vec3 position;out vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0,1);}",fragmentShader:"precision highp float;in vec2 v;out vec4 o;uniform sampler2D a,b,c,d,e,g,cap;uniform vec4 k,q,w,g1,g2,uVel;uniform vec2 px;\n"+f,uniforms:Object.fromEntries([..."abcdeg"].map(x=>[x,{value:null}]).concat([["cap",{value:null}],["k",{value:new THREE.Vector4()}],["q",{value:new THREE.Vector4()}],["w",{value:new THREE.Vector4()}],["g1",{value:new THREE.Vector4(1,1,1,0)}],["g2",{value:new THREE.Vector4()}],["uVel",G.uVel],["px",{value:new THREE.Vector2()}]])),depthTest:false,depthWrite:false,transparent:!!bl,...(bl?{blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor}:{})});
  this.pAdd=pm("void main(){vec4 c=texture(a,v);o=vec4(min(max(c.rgb,0.),vec3(60.))*k.x,k.x);}",0,1);
  this.pDn=pm("void main(){vec3 c=vec3(0);for(int i=-1;i<=2;i++)for(int j=-1;j<=2;j++)c+=texture(a,v+(vec2(i,j)-.5)*px).rgb;c/=16.;if(k.x>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(k.x,k.x*2.2,l);}o=vec4(c,1);}");
  this.pBl=pm("void main(){vec3 c=vec3(0);float s=0.;for(int i=-7;i<=7;i++){float w=exp(-float(i*i)/18.);c+=texture(a,v+px*float(i)).rgb*w;s+=w;}o=vec4(c/s,1);}");
  this.pFin=pm(`float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
// True Stephen Hill Fitted ACES Filmic RRT+ODT (sRGB->AP1->RRT/ODT->sRGB: preserves sapphire blues & sunset highlight rolloff!)
vec3 acesHill(vec3 x){
 mat3 M1=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777);
 mat3 M2=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);
 vec3 v=M1*max(x,vec3(0.));vec3 a=v*(v+.0245786)-.000090537;vec3 b=v*(.983729*v+.4329510)+.238081;
 return clamp(M2*(a/b),0.,1.);}
void main(){vec2 u=v;
 vec3 bl=texture(b,u).rgb*.5+texture(c,u).rgb*.35+texture(d,u).rgb*.3+texture(e,u).rgb*.3;
 vec3 col=texture(a,u).rgb;
 // 7-tap optical velocity/radial cinema motion blur driven by frame camera speed uVel (center-protected for razor hero clarity!)
 if(uVel.w>.002){float peri=smoothstep(.08,.52,length(u-.5));vec2 mv=uVel.xy*(.35+.65*peri)+(u-.5)*uVel.z*peri;float ml=length(mv);if(ml>.0004){mv*=min(ml,.0085)/ml;vec3 acc=vec3(0.);for(int i=-3;i<=3;i++){float wt=1.-abs(float(i))/4.2;acc+=texture(a,clamp(u+mv*(float(i)/3.),vec2(.001),vec2(.999))).rgb*wt;}col=acc/3.857;}}
 col+=bl*k.x;col+=vec3(1.,.97,.9)*k.z;
 col*=k.y;vec2 p=(u-.5)*vec2(.86,1.);float vg=smoothstep(.95,.3,length(p)*1.35);col*=mix(1.,vg,q.x);
 col=acesHill(col*.96);col=pow(col,vec3(1./2.2));float l=dot(col,vec3(.2126,.7152,.0722));col=mix(vec3(l),col,q.y);col=mix(col,col*col*(3.-2.*col),q.z*.55);col+=w.rgb*(1.-l)*(1.-l);col=clamp(col,0.,1.);col=mix(col*g1.rgb+g2.rgb,col,.55*smoothstep(.75,1.,l));
 col+=(h(gl_FragCoord.xy+k.w*61.)-.5)*.008;if(q.w>.5){vec4 t=texture(cap,vec2(u.x,1.-u.y));col=col*(1.-t.a)+t.rgb;}o=vec4(col,1);}`.replace("uniform vec3 c","")); // names a..e are textures
  this.b=[];let w=W,hh=H;for(let i=0;i<4;i++){w=Math.ceil(w/(i?2.5:2));hh=Math.ceil(hh/(i?2.5:2));this.b.push([rt(w,hh,THREE.HalfFloatType),rt(w,hh,THREE.HalfFloatType)])}
  this.cc=document.createElement("canvas");this.cc.width=W;this.cc.height=H;this.ct=new THREE.CanvasTexture(this.cc);this.ct.colorSpace=THREE.NoColorSpace;this.ct.premultiplyAlpha=true;this.ct.flipY=false;this.ct.generateMipmaps=false;this.ct.minFilter=THREE.LinearFilter;}
 quad(m,t){this.fsq.material=m;this.r.setRenderTarget(t);this.r.render(this.fs,this.fc)}
 lightCam(dir,c,R,rot){const o=this.oc;o.left=o.bottom=-R;o.right=o.top=R;o.near=0;o.far=R*8;o.position.copy(dir).multiplyScalar(R*4).add(c);o.up.set(Math.sin(rot),.01,Math.cos(rot));if(Math.abs(dir.dot(o.up))>.98)o.up.set(1,0,0);o.lookAt(c);o.updateMatrixWorld();o.updateProjectionMatrix();return o}
 // S: {scene, N, pose(ts), cam:{p,t,fov,roll,ap,fd}, focus, R, skyR, sunSize, look}
 frame(t,shot){const r=this.r,N=shot.N??32,sc=shot.scene,fps=shot.fps??30,sh=(shot.shutter??.45)/fps;r.setRenderTarget(this.acc);r.setClearColor(0,0);r.clear();const hal=(i,b)=>{let f=1,x=0;while(i>0){f/=b;x+=f*(i%b);i=Math.floor(i/b)}return x};
  let c0p=null,c0f=null,c0fov=35,c1p=null,c1f=null,c1fov=35,rt0=null,up0=null;
  for(let i=0;i<N;i++){const ts=Math.min(shot.t1-1e-4,Math.max(shot.t0,t+((i+.5)/N-.5)*sh));const st=shot.pose(ts,t);G.uTime.value=st.wt??ts;sc.updateMatrixWorld(true);
   const j=(i*7+3)%N,h1=hal(j+1,2),h2=hal(j+1,3),h3=hal(i+1,5),h4=hal(i+1,7);
   // sun & sky shadow maps (on --tier turbo shadowReuse computes shadows once per frame -> 3-5x faster!)
   const sd=(st.sun??shot.sun).clone().normalize(),a=h1*6.283,q=Math.sqrt(h2)*(shot.sunSize??.02),t1=V3(0,1,0).cross(sd).normalize(),t2=sd.clone().cross(t1);const sj=this.shadowReuse?sd.clone():sd.clone().addScaledVector(t1,Math.cos(a)*q).addScaledVector(t2,Math.sin(a)*q).normalize();
   if(!this.shadowReuse||i===0){G.uSunDir.value.copy(sj);const foc=st.focus??shot.focus,R=st.R??shot.R??12;G.uPass.value=1;let o=this.lightCam(sj,foc,R,h3*6.28);G.uSunS.value=null;G.uSkyS0.value=null;G.uSkyS1.value=null;r.setClearColor(0xffffff,1);r.setRenderTarget(this.sun);r.clear();r.render(sc,o);G.uSunM.value.multiplyMatrices(o.projectionMatrix,o.matrixWorldInverse);for(let k=0;k<2;k++){const n=i*2+k,M2=N*2,y=this.shadowReuse?(k===0?.38:.74):((((n*(M2>40?37:13)+5)%M2)+.5)/M2),yy=.06+.94*y,ph=this.shadowReuse?(k===0?.9:4.04):(n*2.39996+.7),s=Math.sqrt(1-yy*yy);const d=V3(Math.cos(ph)*s,yy,Math.sin(ph)*s);o=this.lightCam(d,foc,shot.skyR??R,ph);r.setRenderTarget(this.sky[k]);r.clear();r.render(sc,o);G.uSkyM.value[k].multiplyMatrices(o.projectionMatrix,o.matrixWorldInverse);G.uSkyD.value[k].copy(d);const L=G.uHor.value.clone().lerp(G.uZen.value,Math.min(1,yy/.8));G.uSkyC.value[k].copy(L).multiplyScalar(shot.skyK??1.0)}}
   G.uPass.value=0;G.uSunS.value=this.sun.depthTexture;G.uSkyS0.value=this.sky[0].depthTexture;G.uSkyS1.value=this.sky[1].depthTexture;
   const c=this.cam,C=st.cam;c.fov=C.fov??35;c.aspect=this.W/this.H;c.near=C.near??.2;c.far=C.far??4000;c.position.copy(C.p);
   // Smooth Quaternion camera basis (eliminates Euler roll/look gimbal artifacts!)
   const fwd=C.t.clone().sub(C.p),fd=C.fd??fwd.length();fwd.normalize();
   const worldUp=V3(0,1,0);const baseR=fwd.clone().cross(worldUp);if(baseR.lengthSq()<1e-5)baseR.set(1,0,0);baseR.normalize();const baseU=baseR.clone().cross(fwd).normalize();
   const qRoll=new THREE.Quaternion().setFromAxisAngle(fwd,C.roll??0);const rt=baseR.clone().applyQuaternion(qRoll),up=baseU.clone().applyQuaternion(qRoll);
   c.up.copy(up);c.lookAt(C.t);
   if(i===0){c0p=C.p.clone();c0f=fwd.clone();c0fov=c.fov;rt0=rt.clone();up0=up.clone();}
   if(i===N-1){c1p=C.p.clone();c1f=fwd.clone();c1fov=c.fov;}
   G.uLens.value.set(C.ap??0,fd);const la=h4*6.283,lr=Math.sqrt(((i*11+2)%N+.5)/N)*(C.ap??0),lx=Math.cos(la)*lr,ly=Math.sin(la)*lr;c.position.addScaledVector(rt,lx).addScaledVector(up,ly);
   c.updateProjectionMatrix();const e=c.projectionMatrix.elements,nh=Math.tan(c.fov*Math.PI/360);e[8]+=-lx/(fd*nh*c.aspect)+(h1-.5)*2/this.W;e[9]+=-ly/(fd*nh)+(h2-.5)*2/this.H;c.projectionMatrixInverse.copy(c.projectionMatrix).invert();c.updateMatrixWorld();
   r.setRenderTarget(this.main);r.setClearColor(shot.bg??0,1);r.clear();r.render(sc,c);this.pAdd.uniforms.a.value=this.main.texture;this.pAdd.uniforms.k.value.x=1/N;r.autoClear=false;this.quad(this.pAdd,this.acc);r.autoClear=true;this.last=st}
  // Compute real stateless optical motion-blur velocity vector from shutter endpoints (pure function of t, calibrated to 180° cinema shutter!)
  if(c0f&&c1f&&N>=2){const df=c1f.clone().sub(c0f),dp=c1p.clone().sub(c0p);const fdAvg=Math.max(8.,G.uLens.value.y);const vx=(df.dot(rt0)-dp.dot(rt0)/fdAvg)*.52;const vy=(df.dot(up0)-dp.dot(up0)/fdAvg)*.52;const vz=((c1fov-c0fov)/Math.max(15.,c0fov)+dp.dot(c0f)/fdAvg)*.32;const mag=Math.hypot(vx,vy,vz);G.uVel.value.set(vx,vy,vz,mag>0.0025&&mag<0.14?Math.min(1,mag*16):0);}else{G.uVel.value.set(0,0,0,0);}
  let src=this.acc.texture,L=this.last.look??shot.look??{};this.b.forEach(([x,y],i)=>{this.pDn.uniforms.a.value=src;this.pDn.uniforms.px.value.set(1/(src.image.width),1/(src.image.height));this.pDn.uniforms.k.value.x=i?0:(L.th??1.1);this.quad(this.pDn,x);src=x.texture;for(let q=0;q<2;q++){this.pBl.uniforms.a.value=x.texture;this.pBl.uniforms.px.value.set(1/x.width,0);this.quad(this.pBl,y);this.pBl.uniforms.a.value=y.texture;this.pBl.uniforms.px.value.set(0,1/x.height);this.quad(this.pBl,x)}});
  const F=this.pFin.uniforms;F.a.value=this.acc.texture;[..."bcde"].forEach((n,i)=>F[n].value=this.b[i][0].texture);F.k.value.set(L.bloom??.5,(L.exp??1)*(this.last.exp??1),this.last.flash??0,(t*fps)%97);F.q.value.set(L.vig??.55,L.sat??.92,L.con??.35,this.overlay?1:0);F.w.value.set(...(L.tint??[.0,.008,.022]),0);const gd=this.grade?.(t,shot);F.g1.value.set(...(gd?gd.slice(0,3):[1,1,1]),0);F.g2.value.set(...(gd?gd.slice(3):[0,0,0]),0);
  if(this.overlay){this.overlay(this.cc.getContext("2d"),t);this.ct.needsUpdate=true;F.cap.value=this.ct;}this.quad(this.pFin,null)}
 pixels(){const g=this.r.getContext(),b=new Uint8Array(this.W*this.H*4);g.bindFramebuffer(g.FRAMEBUFFER,null);g.readPixels(0,0,this.W,this.H,g.RGBA,g.UNSIGNED_BYTE,b);return b}}
