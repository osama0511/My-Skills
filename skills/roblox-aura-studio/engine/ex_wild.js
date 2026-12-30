// EXAMPLES: horned monster over a town 0-2.6 s, handshake 3-4 s, planet breaks 4-6.2 s, a hero whose steps destroy everything 7-12 s
import{THREE,V3,G,M,geo,Wd,MD,mood,sin,cos,PI,abs,min,max,exp,pow,mix,cl,ss,eo,ei,io,hs,pulse,shk,emit}from"./setup.js";
import * as Tw from"./town.js";import * as St from"./sets.js";import{space}from"./space.js";import{merge}from"./chars.js";
export default async X=>{const{N,J,K,T,st,E,W,add,camAt,flare,rg,fk,PB,SB,GB}=X;
 X.hat=()=>{};Wd.snow.value=0;X.snow=0;
 // ================= 1 MONSTER: horned giant, fire sky, small town
 const mm=T.head.children.find(o=>o.geometry===geo("oHead")).material,hair=T.head.children.filter(o=>o.geometry===geo("oHair"));
 const HL=[];for(const s of[-1,1]){let p=V3(s*1.05,2.0,.1),a=s*-1.05;for(let i=0;i<9;i++){const r=.46*(1-i/9.6),h=.44,d=V3(-sin(a),cos(a),.10+.05*i).normalize();const q=new THREE.Quaternion().setFromUnitVectors(V3(0,1,0),d);HL.push([new THREE.CylinderGeometry(.46*(1-(i+1)/9.4),r,h*1.12,14),new THREE.Matrix4().compose(p.clone().addScaledVector(d,h/2),q,V3(1,1,1)),[.16,.12,.10,3]]);p.addScaledVector(d,h);a+=s*.235}}
 const horns=M(merge(HL),mm,null,T.head);horns.visible=false;
 const FB=mood(PB,{sun:[.35,.45,-.8],sc:[1.0,.46,.24],hor:[.20,.07,.04],zen:[.05,.025,.03],gnd:[.06,.022,.012],bnc:[.04,.015,.01],fog:[.20,.060,.028],fd:.0013,rim:[1.6,.55,.18],sky:{kTop:[.030,.010,.014],kMid:[.17,.035,.018],kHor:[.72,.20,.05],kCl:[.34,.075,.025],kD1:[.035,.012,.010],kD2:[.42,.10,.03],kIn:[1.4,.55,.16],kSunC:[1.2,.5,.15]},mt:[[.075,.028,.022],[.20,.07,.04],[.020,.008,.007],[.09,.03,.018]],look:{vig:.62,sat:1.06,con:.52,bloom:.6,exp:1.10}});
 const town=Tw.cottages([[-30,46,1.05,.5],[33,58,1.15,-.5],[-15,84,1.0,.2],[19,96,1.0,-.25],[-44,92,1.2,.3],[52,104,1.2,-.3]],8);W.add(town);town.visible=false;
 X.hide=()=>{town.visible=false;horns.visible=false;hair.forEach(h=>h.visible=true);T.bib.visible=true;hs2.forEach(h=>h.visible=false)};
 const hs2=[];
 // king's right hand at a world point, fingers to the left, palm away from the camera
 X.gk=p=>{K.root.updateMatrixWorld(true);const iv=K.torso.matrixWorld.clone().invert(),q=p.clone().applyMatrix4(iv),d=w=>{const e=V3(...w).transformDirection(iv);return[-e.x,e.y,e.z]},a=K.arm[0];a.lift=0;a.ik([-q.x,q.y,q.z],{f:d([-1,.06,0]),p:d([.05,-.12,1]),pole:d([.2,-1,-.3])});a.setHand("open")};
 add(0,2.6,{cast:[N],N:28,R:90,skyR:86,sunSize:.08,mood:FB,wind:[4,0,-9],pose:(s,ts,q)=>{X.base(FB,"b",N,T);X.hide();town.visible=true;town.U.kB.value=1.5+.5*sin(ts*31)*exp(-abs(s-1.02)*3);horns.visible=true;hair.forEach(h=>h.visible=false);T.bib.visible=false;
  const up=eo(cl(s/.62)),r=ss(.80,1.02,s)*(1-.25*ss(2.0,2.6,s)),sm=ss(1.45,1.72,s),jit=.02*sin(ts*61)*r;
  X.nox(ts,{hx:-.28,eye:.3});N.root.position.set(0,0,0);N.root.rotation.y=.02;
  T.root.scale.setScalar(8.1);T.root.position.set(0,-80*(1-up),165);T.root.rotation.set(0,PI,0);T.lit(.05);T.set({kB:0,cB:[1.25,.34,.07],cA:[.012,.004,.003]});
  T.pose({hp:[0,-.2-.5*r,0],tr:[.24-.42*r+.02*sin(ts*2),0,jit],h:[.18-.40*r,0,jit*2],feet:[[-2.9,.5,0],[2.9,.5,0]],arms:[0,1].map(i=>({T:[mix(6.4,7.0,r),mix(-1.6,7.4,r),mix(2.2,1.6,r)],f:[.35,mix(-1,.9,r),.35],p:[-1,0,.35],h:"open",pole:[1,mix(.1,-.6,r),-.6]}))});
  T.expr({glow:3.6,open:.85,ang:.42,m:.25+1.5*r+.1*sin(ts*40)*r,br:-.06});[-.56,.56].forEach((x,i)=>flare(i,X.world(T.head,[x,1.42,1.7]),20+8*r,.40*up,[1.9,.75,.22]));
  const c=camAt([0,12,0],[mix(.50,.50,q),mix(.90,.93,q)],mix(52,45,io(q)),0,mix(.24,.27,q),50,.05,{roll:-.02+.03*q});X.vor(c,.5,.30,0,1);X.kick(c,ts,1.1*exp(-abs(s-.62)*7)*(s>.6?1:.4)+1.0*r*(1-.4*ss(1.7,2.6,s)),14);
  E.du.set({Kind:1,T:ts,S:-.3,E:.75,C:[0,1,140],Box:[120,3,40],V:[0,16,-14],Vr:[34,12,20],Life:1.7,Sz:15,Grow:2.4,Drag:1.2,Col:[.40,.16,.09],Den:.10});
  if(s>.8)E.st.set({Kind:1,T:ts,S:.85,E:2.6,C:X.world(T.head,[0,.35,2.6]).toArray(),Box:[9,3,3],V:[0,-14,-95],Vr:[38,16,20],Life:.9,Sz:11,Grow:2.5,Drag:1.4,Den:.022,Col:[1.1,.40,.12]});
  E.sp.set({Kind:0,T:ts,S:-3,E:9,C:[0,18,30],Box:[80,50,70],V:[1.5,9,-4-26*r],Vr:[5,5,5],G:[0,2,0],Drag:.2,Life:2.2,Sz:.12,Str:.03,Col:[3.4,1.3,.30],Col2:[2.4,.55,.10],Tw:.7,I:.8,Turb:1.2});
  E.fk1.set({Kind:2,T:ts,S:-9,E:99,C:[0,14,8],Box:[44,34,40],V:[1,1.2,-3-34*r],Vr:[2,2,2],Life:2.4,Sz:.13,Turb:.8,Col:[.9,.32,.12],Col2:[.5,.2,.12],Fade:.35,I:.8});return{...c,focus:V3(0,16,46),flash:.05*pulse(s,.96,.04)}}});
 // ================= 2 HANDSHAKE: two hands meet, then the planet goes
 const HB=mood(GB,{sun:[.55,.62,-.85],sc:[2.05,1.40,.90],look:{vig:.66,bloom:.5}});
 add(3,4.02,{cast:[N,K],N:36,R:16,skyR:16,sunSize:.07,mood:HB,wind:[5,1,-4],pose:(s,ts,q)=>{X.base(HB,"b",N,K);X.hide();X.leaf(ts,[0,10,8],[46,26,36],{n:120});const c1=ei(cl(s/.40)),hit=s-.40,sq=hit>0?exp(-hit*9)*sin(hit*46):0;
  N.root.position.set(-4.9,0,0);N.root.rotation.y=PI/2+.42;K.root.scale.setScalar(1.34);K.root.position.set(6.1,0,.6);K.root.rotation.y=-PI/2-.42;
  N.idle(ts,{});N.bowl.visible=false;N.pock.visible=false;N.arm[0].hand.visible=true;N.expr({eye:.30,slant:.05});N.headPose(.05,.16,0);X.arm(N,1,[4.0,.4,.4],[.2,-1,.1],[-1,0,.3],{h:"relax",pole:[1,.1,-.7],sc:1.16});
  const P=V3(-.15,8.3+.35*sq,-1.0);const off=mix(3.0,0,c1);
  X.armW(N,0,P.clone().add(V3(-1.38-off,-.2*off,.30)),[1,.06,0],[.05,-.12,-1],{h:"cup",sc:1.24,pole:[-.2,-1,.3]});
  K.pose({hp:[0,-.2,0],tr:[.10,0,0],h:[.05,-.12,0],arms:[{T:[3.7,.5,.7],f:[-.05,-1,.15],p:[-1,0,.2]},{T:[3.7,.5,.7],f:[-.05,-1,.15],p:[-1,0,.2]}]});K.expr({L:.8,R:.8,sl:.45,m:0});
  X.gk(P.clone().add(V3(1.55+off*1.1,-.2*off,-.34)));
  const c=camAt(P.toArray(),[.5,mix(.60,.57,q)],mix(29,hit>0?22:27,hit>0?eo(cl(hit/.3)):q),.0,.05,37,.16,{roll:.02*sq});X.kick(c,ts,hit>0?.45*exp(-hit*6):0,16);
  if(hit>-.02){const k=exp(-max(0,hit)*4.2);flare(0,P.clone().add(V3(0,0,-1.6)),mix(7,20,cl(hit/.5)),1.0*k+.10,[1.9,1.6,1.2]);for(let i=0;i<4;i++){const u=(hit-.04*i)/.5;if(u>0&&u<1)X.wave(i,[P.x,P.y,P.z-.8],mix(1,26,eo(u)),1.5*(1-u),ts*3+i,.03,[1.9,1.6,1.1])}X.wv.forEach(w=>w.rotation.set(0,0,0));
   E.sp.set({Kind:0,T:ts,S:3.40,E:3.47,Once:1,C:P.toArray(),Box:[.4,.6,.4],V:[0,4,-4],Vr:[40,34,26],G:[0,-10,0],Drag:2.2,Life:.8,Sz:.05,Str:.04,Col:[3.2,2.3,1.2],Col2:[2.4,.9,.2],Tw:.5,I:1});E.du.set({Kind:1,T:ts,S:3.40,E:3.50,Once:1,C:P.toArray(),Box:[1,1,1],V:[0,0,-2],Vr:[26,18,12],Life:.9,Sz:1.7,Grow:2.6,Drag:2.4,Col:[.9,.7,.5],Den:.09})}
  return{...c,focus:V3(P.x,P.y,P.z),flash:(hit>0?.5:0)*exp(-max(0,hit)*18)+.9*ss(.94,1.02,s)}}});
 // planet
 const SP=await space(),ES={};for(const[k,n,sd,o]of[["sp",900,11,7],["sp2",700,21,7],["ic",900,12,6],["sm",170,13,5]]){ES[k]=emit(n,{seed:sd,order:o});SP.earth.add(ES[k])}
 const RK=St.rocks(44,0),RS=St.rocks(70,1);SP.scene.add(RK,RS);
 const L0=mood(MD.DAY,{sun:[.55,.60,.55],sc:[2.6,2.5,2.35],fd:0,hor:[.10,.12,.18],zen:[.05,.06,.12],gnd:[.03,.03,.05],bnc:[.02,.02,.03],rim:[.5,.7,1.2]});
 add(4.02,6.2,{scene:SP.scene,N:26,R:3,skyR:3,focus:V3(),mood:L0,look:{bloom:.85,vig:.38,con:.42,sat:1.10,tint:[0,0,.012],exp:1},pose:(s,ts,q)=>{X.setM(L0);for(const k in ES)ES[k].reset();G.uPL.value.w=0;const B=.62,h=s-B,o=eo(cl(h/1.5)),cr=ss(.02,.50,s),T0=4.02+B;
  SP.earth.rotation.set(.10,-.35-.10*q,.42,"ZYX");SP.half.forEach((x,i)=>{const d=i?-1:1;x.g.position.set(d*(h>0?.06+1.15*o:0),(h>0?d*-.10*o:0),0);x.g.rotation.set(d*.35*o,d*.55*o,0);x.e.uF.value.set(-2.12+s*.06,.32,0,0);x.e.kB.value=h>0?1.4*exp(-h*1.5):1.7*cr;x.d.visible=h>.004;x.c.kA.value=1.25-.35*o});
  SP.sp.visible=h>0;SP.sp.U.uK.value=h>0?1.5*exp(-h*.8):0;SP.sp.U.uT.value=ts;SP.dust.visible=false;SP.sp2.visible=h>0;SP.sp2.U.uK.value=h>0?1.2*(1-ss(.9,1.6,h)):0;SP.sp2.U.uT.value=ts*.7;
  SP.fl.visible=true;SP.fl.position.set(0,0,h>0?1.6:1.35);SP.fl.U.uK.value=1;SP.fl.U.uA.value=h>0?1.9*exp(-h*2.6)+.25:.75*cr;SP.fl.scale.setScalar(h>0?mix(5,11,cl(h/.35)):mix(1.2,3.2,cr));
  SP.rings.forEach((r,i)=>{const u=(h-.05*i)/1.25;r.visible=u>0&&u<1;if(r.visible){r.scale.setScalar(1.02+eo(u)*(3.4-.7*i));r.position.x=(i-1)*.05;r.U.kA.value=1.7*(1-u)}});
  [RK,RS].forEach((R,j)=>{R.visible=h>0;R.set(i=>{const r=n=>hs(i+j*61,n)-.5,a=2*PI*hs(i+j*61,1),e=r(2)*1.5,v=.7+1.9*hs(i+j*61,3),d=eo(cl(h/1.9))*v*2.0+.35;return[[r(4)*.5+r(5)*2.4*o,sin(a)*d+e*.3*o,cos(a)*d*.8+.35*o],[h*4*r(6)+i,h*5*r(7),i],h>0?(j?.028:.070)*(.5+1.8*pow(hs(i,9),2))*ss(.02,.35,h):.0001]})});
  if(h>-.02){ES.sp.set({Kind:0,Col:[3.4,1.9,.7],Col2:[2.2,.6,.12],T:ts,S:T0,E:T0+.12,Once:1,C:[0,0,0],Box:[.1,1.7,1.7],Vr:[3.0,2.6,2.2],G:[0,0,0],Drag:1.1,Life:1.6,Sz:.009,Str:.05,Tw:.4,I:1});ES.sp2.set({Kind:0,Col:[2.6,2.2,1.6],Col2:[2.0,.8,.3],T:ts,S:T0,E:T0+.05,Once:1,C:[0,0,0],Box:[.2,.6,.6],Vr:[6,6,5],G:[0,0,0],Drag:1.0,Life:1.3,Sz:.010,Str:.06,Tw:.3,I:1});ES.ic.set({Kind:2,Col:[1.0,.75,.5],Col2:[.7,.5,.4],T:ts,S:T0,E:T0+.2,Once:1,C:[0,0,0],Box:[.3,1.9,1.9],Vr:[1.7,1.6,1.6],G:[0,0,0],Drag:.8,Life:1.8,Sz:.016,Tw:.7,I:1});ES.sm.set({Kind:1,Col:[1.5,.62,.22],T:ts,S:T0,E:T0+.12,Once:1,C:[0,0,.1],Box:[.2,1.4,1.4],Vr:[1.3,1.0,1.0],G:[0,0,0],Life:1.3,Sz:.22,Grow:2.8,Drag:1.6,Den:.10,Fade:1.2})}
  const k=shk(ts,.012*cr*(h<0?1:0)+(h>0?.09*exp(-h*4):0),15),z=h>0?mix(6.1,8.4,o):mix(6.9,5.9,eo(cl(s/B)));const cm={p:V3(k[0]+mix(-.5,.4,q),.25+k[1],z),t:V3(.02,0,0),fov:46,ap:0,fd:5};X.setCam(cm);return{cam:cm,focus:V3(),flash:.9*exp(-s*16)+(h>0?.7*exp(-h*15):0)}}});
 // ================= 3 AURA: every step wipes out more
 const AB=mood(PB,{sun:[.30,.42,-.85],sc:[.95,1.05,1.45],hor:[.13,.17,.27],zen:[.05,.065,.13],gnd:[.045,.05,.07],bnc:[.03,.035,.05],fog:[.10,.135,.22],fd:.0012,rim:[1.3,1.25,1.0],rimD:[0,.35,1],sky:{kTop:[.016,.022,.055],kMid:[.055,.085,.17],kHor:[.24,.33,.52],kCl:[.13,.17,.28],kD1:[.02,.026,.05],kD2:[.15,.19,.32],kIn:[1.4,1.15,.62],kSunC:[1,.9,.6]},mt:[[.045,.055,.095],[.11,.14,.22],[.012,.015,.026],[.05,.062,.10]],look:{vig:.62,sat:1.05,con:.52,bloom:.62,exp:1.12}});
 const HP=[[-15.5,30,.90,.45],[16.5,37,.95,-.5],[-20,58,1.05,.2],[22,66,1.05,-.25],[-32,84,1.1,.15],[34,92,1.1,-.2],[-13,104,1.0,.3],[15,112,1.0,-.3]];HP.forEach(([x,z,k,r],i)=>{const h=Tw.cottages([[0,0,k,r]],20+i);W.add(h);h.visible=false;hs2.push(h)});
 const L1=.35,Z0=14.6,SP2=3.4,ST=[0,1,2,3].map(i=>7+L1+i);
 add(7,12,{cast:[N],N:30,R:46,skyR:44,sunSize:.08,mood:AB,wind:(t=>[3*sin(t*5),3,14]),pose:(s,ts,q)=>{X.base(AB,"b",N,...X.ring);X.hide();X.ring.forEach(g=>g.visible=false);const ph=(s-L1)*PI,z=Z0-SP2*s,w1=eo(cl((ts-ST[1]-.03)/.45)),w2=ts-ST[2],w3=eo(cl((ts-ST[3]-.05)/.9)),im=ST.reduce((a,t,i)=>a+(ts>=t?exp(-(ts-t)*6)*(.45+.35*i):0),0);
  N.idle(ts,{});N.root.position.set(0,0,z);N.root.rotation.y=PI;const ft=[0,1].map(i=>{const a=((ph+i*PI)%(2*PI)+2*PI)%(2*PI),sn=a<PI,x=sn?a/PI:(a-PI)/PI;return[sn?mix(1.75,-1.65,x):mix(-1.65,1.75,x*x*(3-2*x)),sn?0:1.0*sin(x*PI),sn?0:x]}),b=abs(sin(ph));
  N.stand(ts,.3,{y:-.42+.26*b,x:.16*cos(ph),lean:.07,tw:.10*cos(ph),yaw:-.08*cos(ph),feet:ft.map(([a,y],i)=>[(i?1:-1)*.98,1.22+y,a]),ft:ft.map(([a,y,x])=>x>0?.55*sin((1-x)*PI)*(x<.6?1:.3):0)});N.headPose(.16-.03*b,-.05*cos(ph),.02);N.expr({eye:.62,slant:.16,brow:-.02});N.bowl.visible=false;
  for(const i of[0,1]){const sw=(i?1:-1)*cos(ph);X.arm(N,i,[3.9,.35,.45+1.15*sw],[.12,-1,.12+.35*sw],[-1,0,.3],{h:"relax",pole:[1,.1,-.7],sc:1.16})}
  // eyes, body glow
  [-.52,.52].forEach((x,i)=>flare(i,X.world(N.head,[x*.92,1.20,1.68]),2.0+1.2*im,.42+.3*min(1,im),[1.8,1.45,.7]));G.uPL.value.set(0,9,z-9,10+26*im);G.uPLc.value.set(1.2,1.0,.62);
  // field lies down, houses fly, mountains break
  X.wf.scale.y=mix(1,.10,w1);X.mf.scale.y=mix(1,.03,w3);X.ff.visible=X.mf.visible=true;X.ff.visible=w1<.5;
  hs2.forEach((h,i)=>{const[x,z0,k]=HP[i],d=Math.hypot(x,z0-(Z0-SP2*2.35))/210,u=w2-d;h.visible=u<2.2;const sd=Math.sign(x),v=max(0,u);const f=1-exp(-v*3.0);h.position.set(x+sd*(46+22*hs(i,1))*f,(30+22*hs(i,2))*f-9*v*v*.9,z0+(70+50*hs(i,3))*f);h.rotation.set(v*(1.6+1.6*hs(i,4)),v*(hs(i,5)-.5)*4,-sd*v*(1.8+1.4*hs(i,6)));h.U.kB.value=u>0?1.6*exp(-v*3):1.3});
  // rings on the ground at every step
  ST.forEach((t,i)=>{const u=(ts-t)/(.75+.12*i);if(u>0&&u<1){const pz=Z0-SP2*(t-7)-1.7;rg(i%3,[i%2?1:-1,.35,pz],mix(1.5,26+30*i,eo(u)),(1.1+.3*i)*(1-u),[PI/2,0,0],[1.7,1.4,.8]);X.wave(i,[0,1.0+i,pz],mix(2,22+34*i,eo(u)),1.3*(1-u),ts*3+i,.04,[1.7,1.45,.9])}});
  const li=ST.filter(t=>ts>=t-.001).length-1;if(li>=0){const t=ST[li],pz=Z0-SP2*(t-7)-1.7,k=[.7,1.3,2.0,3.2][li];E.du.set({Kind:1,T:ts,S:t,E:t+.06,Once:1,C:[0,.6,pz+4],Box:[4*k,.5,4*k],V:[0,4+3*li,8*li],Vr:[42*k,5+3*li,40*k],Life:1.25+.2*li,Sz:2.0+1.7*li,Grow:2.4,Drag:1.9,Col:[.15,.16,.21],Den:.085});
   st[2].set({T:ts,Mode:1,S:t+.01,C:[0,2,pz+12],Box:[30+22*li,2,34+20*li],V:[0,15+7*li,22+10*li],Vr:[26+10*li,12,18],G:20,Dr:.9,Sz:1.7,W:.12,n:li?640:160,Gl:.2,Sp:6,Fl:.05,Lf:2.0,Col:[.55,.42,.22]});
   E.sp3.set({Kind:0,T:ts,S:t,E:t+.05,Once:1,C:[li%2?1:-1,.5,pz],Box:[1,.2,1],V:[0,10,0],Vr:[30,14,26],G:[0,-16,0],Drag:1.3,Life:.9,Sz:.055,Str:.045,Col:[3,2.3,1.0],Col2:[2.4,1.0,.3],Tw:.5,I:1})}
  // aura: light that climbs around him
  E.sp.set({Kind:0,T:ts,S:-9,E:99,C:[0,2.5,z+.6],Box:[6.8,5,4.5],V:[0,11+6*im,1.0],Vr:[1.8,4,1.6],G:[0,3,0],Drag:.2,Life:.85,Sz:.060,Str:.030,Col:[2.6,1.35,.26],Col2:[2.0,.7,.10],Tw:.4,I:.75+.5*min(1,im),Turb:1.4});
  E.st.set({Kind:1,T:ts,S:-9,E:99,C:[0,2.5,z+1.8],Box:[6.5,3,2.2],V:[0,11+5*im,1.5],Vr:[1.2,2.5,1],Life:.95,Sz:2.0,Grow:1.7,Drag:.2,Turb:1.6,Den:.075*(1+.6*im),Col:[1.25,.62,.10]});
  st[0].set({T:ts,C:[0,13,z+2],Box:[46,32,50],V:[2,7,9],Sz:.8,W:.5,n:150,Le:1,Gl:.35,Sp:2.4,Col:[.46,.40,.16]});
  const c=X.mixCam(ts,[[7,camAt([0,10.6,Z0],[.50,.52],33,.10,.09,44,.10)],[ST[2],camAt([0,10.6,Z0-SP2*2.35],[.50,.60],41,-.02,.12,46,.07),"io"],[ST[3]+.25,camAt([0,10.6,Z0-SP2*3.6],[.50,.68],50,-.05,.17,49,.05),"o"],[12,camAt([0,10.6,Z0-SP2*5],[.50,.66],42,-.02,.18,49,.05)]]);X.vor(c,.5,.24,.62*w3,ss(1.2,2.6,s));X.kick(c,ts,.95*im,14);
  return{...c,focus:V3(0,9,z+8),flash:.22*ST.reduce((a,t,i)=>a+pulse(ts,t+.02,.035)*(.28+.16*i),0)}}});
};
