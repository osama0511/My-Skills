// emitters: sparks (kind 0), lit snow smoke (kind 1), soft flakes / glitter (kind 2). Everything is a pure function of time.
import{THREE,V3,G,M,rnd,reseed}from"./gl.js";
const R=(a,b)=>a+(b-a)*rnd();
const VS=`precision highp float;in vec3 position;in vec4 a,b,c;uniform mat4 modelMatrix,viewMatrix,projectionMatrix;uniform vec3 uC,uBox,uV,uVr,uG,uSunDir,cameraPosition;uniform vec4 uGapP;uniform vec2 uLens;
uniform float uKind,uT,uS,uE,uLife,uOnce,uDrag,uSz,uGrow,uStr,uTurb,uDl,uOut,uEdge,uSplit,uFloor,uFade,uRad;out vec2 v;out float al,ds,q,wx,sd;out vec3 sv;
void main(){v=position.xy;float life=uLife*(.55+.9*c.x);float birth;
 if(uOnce>.5)birth=uS+b.w*(uE-uS)+uDl*(a.y+.5);else{float k=floor((uT-uS)/life+b.w);birth=uS+(k-b.w)*life;}
 float age=uT-birth;q=age/life;al=(age<0.||q>1.||birth>uE+uDl+1e-4||birth<uS-1e-4)?0.:1.;age=max(age,0.);float side=a.x<0.?-1.:1.;
 vec3 p0=uC+a.xyz*uBox;if(uSplit>0.)p0.x+=side*uSplit;if(uEdge>0.)p0.x=side*(uGapP.x*smoothstep(0.,uGapP.z,uGapP.y-p0.z)+abs(a.x)*uBox.x*2.)+uC.x;
 vec3 r=b.xyz;if(uRad>0.)r=normalize(r+1e-3)*(.35+.65*c.y);vec3 V=uV*(.55+.9*c.z)+r*uVr;V.x+=side*uOut*(.35+.9*c.y);
 float dr=max(uDrag,1e-3);float ex=exp(-dr*age);vec3 p=p0+V*(1.-ex)/dr+.5*uG*age*age;vec3 ve=V*ex+uG*age;
 p+=uTurb*age*vec3(sin(uT*2.1+b.x*17.),.6*sin(uT*1.7+b.y*19.),cos(uT*1.9+b.z*23.));p.y=max(p.y,uFloor+.35*uSz*step(.5,uGrow-1.));
 float sz=uSz*(.45+1.1*a.w*a.w)*mix(1.,uGrow,1.-exp(-2.6*q));al*=smoothstep(0.,uKind>.5&&uKind<1.5?.24:.06,q)*pow(max(1.-q,0.),uFade);wx=p.x;sd=c.w*40.;
 vec4 e=viewMatrix*modelMatrix*vec4(p,1);ds=-e.z;al*=smoothstep(sz*.6+.4,sz*2.2+1.4,ds);if(uKind<.5||uKind>1.5){float s2=max(sz,.75*uLens.x*abs(ds/max(uLens.y,.1)-1.));al*=pow(sz/s2,2.)*(1.+.8*smoothstep(1.,3.,s2/sz));sz=s2;}vec2 d=(viewMatrix*vec4(ve,0)).xy;float L=length(d);d=L>1e-4?d/L:vec2(0,1);
 if(uStr>0.)e.xy+=d*position.y*(sz+L*uStr)+vec2(-d.y,d.x)*position.x*sz;else e.xy+=position.xy*sz;sv=normalize((viewMatrix*vec4(uSunDir,0)).xyz);gl_Position=al>0.?projectionMatrix*e:vec4(2,2,2,1);}`;
const FS=`precision highp float;in vec2 v;in float al,ds,q,wx,sd;in vec3 sv;out vec4 o;uniform int uPass;uniform float uKind,uI,uSil,uFogD,uTw,uT,uDen;uniform vec3 uCol,uCol2,uHor,uZen,uSunCol,uFogC,uGl;
float h21(vec2 p){vec3 r=fract(vec3(p.xyx)*.1031);r+=dot(r,r.yzx+33.33);return fract((r.x+r.y)*r.z);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y);}
float fb(vec2 p){float s=0.,k=.5;for(int i=0;i<4;i++){s+=k*vn(p);p=p*2.1+vec2(3.1,7.7);k*=.5;}return s;}
void main(){if(uPass==1||(uSil>.5&&uSil<1.05)||al<=0.)discard;float r=length(v);
 if(uKind<.5){float k=exp(-r*r*7.)+.9*exp(-r*r*60.);k*=smoothstep(1.,.6,r);float tw=mix(1.,.35+.9*abs(sin(uT*17.+sd)),uTw);vec3 c=mix(uCol,uCol2,smoothstep(.0,.8,q))+vec3(.6)*exp(-r*r*60.);o=vec4(c*k*al*uI*tw,0);return;}
 if(uKind<1.5){vec2 p=v*1.25+vec2(sd,sd*.7);float n=fb(p*1.5+q*.6);float m=fb(p*1.5+q*.6+vec2(.22,.0)),m2=fb(p*1.5+q*.6+vec2(0.,.22));float d=smoothstep(1.,.12,r+(n-.47)*1.15)*smoothstep(1.,.8,r);float k=d*al*uDen;if(k<.002)discard;
  vec3 N=normalize(vec3(v*.85+vec2(n-m,n-m2)*3.2,sqrt(max(.05,1.-r*r))));float di=sat0(dot(N,sv)*.6+.4);vec3 c=uCol*(uHor*1.35*(.62+.38*(N.y*.5+.5))+uSunCol*.3*di)+uGl*exp(-abs(wx)*.16);c=mix(uFogC,c,exp(-ds*uFogD));o=vec4(c*k,k)*uI;return;}
 float k=pow(max(1.-r,0.),1.6)*al;float tw=mix(1.,.3+.9*abs(sin(uT*13.+sd)),uTw);o=vec4(mix(uCol,uCol2,q)*k*uI*tw,k*.35*min(uI,1.));}`.replace("void main(){if","float sat0(float x){return clamp(x,0.,1.);}\nvoid main(){if");
export function emit(n,o={}){reseed(o.seed??7);const g=new THREE.InstancedBufferGeometry();g.setAttribute("position",new THREE.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3));g.setIndex([0,1,2,0,2,3]);const A=new Float32Array(n*4),B=A.slice(),C=A.slice();for(let i=0;i<n;i++){A.set([R(-.5,.5),R(-.5,.5),R(-.5,.5),rnd()],i*4);B.set([R(-1,1),R(-1,1),R(-1,1),rnd()],i*4);C.set([rnd(),rnd(),rnd(),rnd()],i*4)}
 for(const[k,x]of[["a",A],["b",B],["c",C]])g.setAttribute(k,new THREE.InstancedBufferAttribute(x,4));g.instanceCount=n;
 const D={uT:0,uS:0,uE:1,uLife:1,uOnce:0,uDrag:1.5,uSz:.1,uGrow:1,uStr:0,uTurb:0,uDl:0,uOut:0,uEdge:0,uSplit:0,uFloor:-999,uFade:1,uRad:0,uKind:0,uI:1,uTw:0,uDen:.5},V={uC:[0,0,0],uBox:[1,1,1],uV:[0,0,0],uVr:[1,1,1],uG:[0,0,0],uCol:[1,.75,.35],uCol2:[1,.4,.1],uGl:[0,0,0]};
 const U={};for(const k in D)U[k]={value:D[k]};for(const k in V)U[k]={value:V3(...V[k])};for(const k of["uPass","uSil","uFogD","uFogC","uHor","uZen","uSunCol","uSunDir","uGapP","uLens"])U[k]=G[k];
 const m=new THREE.RawShaderMaterial({glslVersion:THREE.GLSL3,uniforms:U,transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,vertexShader:VS,fragmentShader:FS});
 const x=M(g,m,null,null);x.layers.set(1);x.renderOrder=o.order??6;x.U=U;x.set=(p)=>{for(const k in p){const u=U["u"+k];if(!u)throw Error("emit: no setting called "+k+". There are: "+Object.keys(U).filter(n=>/^u[A-Z]/.test(n)).map(n=>n.slice(1)).join(" "));const w=p[k];if(Array.isArray(w))u.value.set(...w);else u.value=w}x.visible=true;return x};
 x.def={...D,...V};x.reset=()=>{for(const k in x.def){const w=x.def[k];if(Array.isArray(w))U[k].value.set(...w);else U[k].value=w}x.visible=false};x.visible=false;return x}
