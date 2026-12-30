// STARTER FILM (11.6 s, 5 shots). Copy to film_<name>.js, change it shot by shot, run with M=./film_<name>.js LEN=<seconds>
// Every shot already follows the checklist: moving camera, bits in the air, breathing, blinks, cloth that reacts, flash + shake + sparks on the hit
import{library}from"./library.js";import{mood,THREE,V3,Wd,mix,cl,ss,eo,io,key,nz,pulse,bl,shk,tk,exp,sin,cos,max,PI}from"./setup.js";import{make,w,g,it,hr}from"./captions.js";
export async function build(F){
 const X=await library(F),{N,J,K,E,st,add,camAt,flare,rg,GB,GF,KB}=X;   // N hero, J girl, K king, X.T giant. GB/GF/KB = moods (light + colours) from ex_king.js
 // add(start, end, {cast:[who has cloth], mood, pose:(s, ts, q)=>picture})   s = seconds in the shot, ts = film time, q = 0-1 through the shot
 // 1 hook: X.base = full reset (mood, "b" = camera looks at the hills | "f" = at the castle, what is visible...), then hero, bits in the air, camera
 add(0,2,{cast:[N],N:36,R:18,skyR:18,mood:GB,pose:(s,ts,q)=>{X.base(GB,"b",N);X.crowd(ts,i=>({hy:.25*sin(i*2)}),6);X.nox(ts,{hx:.12+.04*sin(ts),eye:.32*bl(ts,.9),bowl:[2.05,1.6,2.5]});X.leaf(ts,[0,13,6],[34,26,30]);
  return{...camAt([0,11.9,0],[mix(.5,.505,q),mix(.50,.48,q)],mix(21.5,18.6,q),0,-.02,31,.24),focus:V3(0,8,3)}}});
 // 2 the loud one shouts: mouth only on the words (tk = list of [from,to] in the shot), body leans in, small shake
 add(2,4.2,{cast:[K,N],N:32,R:16,skyR:18,mood:KB,wind:[-6,2,-26],pose:(s,ts,q)=>{X.base(KB,"b",K);const m=tk(s,ts,[[.25,.75],[.95,1.75]],1,6);X.kingAt({hp:[0,-.25,.1],tr:[.18+.06*m,.05*sin(ts*3),0],h:[.10-.16*m,0,.03*sin(ts*21)*m]},{L:.95,R:.95,sl:.55,wide:.35*m,m,bl:[.02,.12],br:[.02,.12]});X.leaf(ts*1.5,[6,17,4],[16,16,16],{n:46,Sz:.8});
  const c=camAt(X.KE(.2,0),[mix(.5,.49,q),mix(.40,.385,q)],mix(17.5,14.4,eo(s/1.2)),.80,.15,33,.24);X.kick(c,ts,.10*m,14);return{...c,focus:V3(8,18,6)}}});
 // 3 the kind one warns: hands act on the words
 add(4.2,6,{cast:[J],N:32,R:16,skyR:18,mood:GF,pose:(s,ts,q)=>{X.base(GF,"f",J);X.lamp(1);const p=io((s-.4)/.4);X.girl(ts,{hx:-.08,hy:.12,hz:.08*p,eye:bl(s,.5),mouth:tk(s,ts,[[.12,.4],[.7,1.4]],.42,10),smile:.1,brow:.12});
  J.arm[1].ik([mix(2.55,3.5,p),mix(.3,4.3,p)+.12*sin(ts*7)*p,mix(.55,2.4,p)],{pole:[1,-.6,-.4],f:[mix(-.1,.55,p),mix(-1,.4,p),mix(.1,.75,p)],p:[-1,0,.1]});J.arm[1].setHand(p>.5?"open":"relax");X.steam(ts);X.leaf(ts,[0,12,-10],[18,16,10],{n:18,Sz:.6,b:{n:12}});
  return{...camAt([.7,12.2,-18.4],[mix(.47,.455,q),mix(.43,.42,q)],mix(17.6,15.4,q),PI+.10,.03,34,.2),focus:V3(0,10,-17)}}});
 // 4 tiny move, huge effect: he taps the king with a spoon. HIT = the contact. Flash, star, rings, sparks, shake and sound on the same frame
 const HIT=6.7;
 add(6,8,{cast:[N,K],N:34,R:30,skyR:28,mood:GB,look:{bloom:.55},wind:[2,0,12],pose:(s,ts,q)=>{X.base(GB,"b",N,K,...X.ring);X.ring.forEach(r=>r.visible=false);const u=ts-HIT,f=u>0?1-exp(-u*2.2):0;X.tap(ts,ss(.35,.68,s));N.expr({eye:.34});
  X.kingAt({hp:[0,-.2-.5*f,0],tr:[.12-.30*ss(0,.2,u),0,0],h:[.2-.3*ss(0,.15,u),0,0]},{L:1,R:1,m:u>0?.6:.1});const dir=V3(.817,0,.577),P=X.world(K.torso,[0,2.42,2.02]).addScaledVector(dir,-1.5);K.root.position.addScaledVector(dir,95*f);
  X.leaf(ts,[4,13,14],[44,26,36],{n:120});if(u>0){flare(0,P,mix(26,8,cl(u*4)),1.5*exp(-u*6),[1.7,1.45,.95]);for(let i=0;i<3;i++){const r=(u-.05*i)/.7;if(r>0&&r<1)rg(i,P.toArray(),mix(.5,24,eo(r)),1.3*(1-r),[0,-2.186,0],[1.7,1.4,.85])}
   E.sp.set({Kind:0,T:ts,S:HIT-.01,E:HIT+.04,Once:1,C:P.toArray(),Box:[.4,.4,.4],V:[8,7,6],Vr:[20,18,20],Life:.8,Sz:.08,Str:.04,G:[0,-22,0],Drag:.8,Col:[3.4,2.5,1.2],Col2:[2.3,1.2,.3]});X.land(ts,HIT+.02,[K.root.position.x,0,K.root.position.z],1.5)}
  const c=X.mixCam(ts,[[6,camAt([4,11,3],[.5,.48],34,-.10,.02,37,.12)],[HIT,camAt([4,11,3],[.5,.48],31,-.05,.03,37,.12)],[HIT+.5,camAt([4,11,3],[.42,.56],50,.10,.06,42,.06),"o"],[8,camAt([4,11,3],[.40,.57],53,.14,.06,42,.06)]]);X.kick(c,ts,u>0?.8*exp(-u*6):0,14);return{...c,focus:V3(5,9,10),flash:.5*pulse(ts,HIT,.035)}}});
 // 5 the hero moment in slow motion: rush up, float while the camera keeps moving, full speed into the landing
 // slow = [[real time, speed]...]. Inside pose, ts is story time (body, dust, hits) and X.rt is real time (camera). node slow.mjs 8 11.6 "<slow>" 9.45 = when the landing is heard
 const slow=[[8.3,1.15],[8.72,1.1],[8.95,.13],[10.35,.13],[10.55,1.1]];
 add(8,11.6,{cast:[N],N:32,R:32,skyR:32,sunSize:.07,mood:GB,slow,look:{bloom:.5,vig:.68},wind:t=>[1,t<8.4?0:t<8.95?-22:14,3],pose:(s,ts,q)=>{X.base(GB,"b",N,...X.ring);X.ring.forEach(r=>r.visible=false);const j=X.jump(N,ts,{a:8.35,T:1.1,h:15});N.root.rotation.y=PI-.35;N.bowl.visible=false;N.expr({eye:mix(.3,.62,j.up),slant:.12*j.up});
  const u=ts-j.land,y=N.root.position.y;if(ts>8.33)X.land(ts,8.35,[0,0,0],.9);if(u>0){X.land(ts,j.land,[0,0,0],1.5);for(let i=0;i<2;i++){const r=(u-.05*i)/.7;if(r>0&&r<1)rg(i,[0,.5,0],mix(2,28,eo(r)),1.1*(1-r),[PI/2,0,0],[1.6,1.3,.9])}}
  X.leaf(ts,[0,14+y*.6,4],[40,34,34],{n:170,V:[1.5,2,1]});const c=camAt([0,10.5+y*.84,0],[mix(.47,.53,q),.47],key(X.rt,[[8,30],[8.8,28],[9.7,23],[10.4,20.5],[11.6,31]]),key(X.rt,[[8,-.25],[10.4,.32],[11.6,.4]]),key(X.rt,[[8,.12],[8.9,.32],[10.4,.40],[10.8,.2],[11.6,.12]]),44,.15,{roll:.05*j.up});X.kick(c,ts,u>0?.7*exp(-u*6):0,13);
  return{...c,focus:V3(0,8+y,2),flash:.2*pulse(ts,j.land,.035)}}});
 X.S.sort((a,b)=>a.t0-b.t0);
 // captions: [from, to, [lines], height]. w white, g gold capitals (stressed, shouting), it italic (kind), hr big blue-white (hero)
 const overlay=make([[0,.8,[g("IN THIS TOWN,",113)],365,1],[.84,2,[w("you never rush him.",80)],398],[2.2,2.8,[g("FASTER!",116)]],[2.9,4.1,[g("I’M A KING!",112)]],[4.3,5.9,[it("Sir... please don’t.")]],[7.1,7.95,[hr("No.",136)]]]);
 return{shots:X.S,enter(){},overlay}}
