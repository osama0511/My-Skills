import {abs,min,max,sqrt,sin,cos,hypot,PI,pow,atan2,cl,mix,ss,U,S,I,sph,ell,box,cap,tor,cyl,pn,rot,noise} from "./sdf.mjs";
const P={};const part=(n,h,lo,hi,f,col)=>P[n]={f,lo,hi,h,col};
const capA=(x,y,z,a,b,r1,r2)=>cap(x,y,z,a[0],a[1],a[2],b[0],b[1],b[2],r1,r2);

const headS=(x,y,z,R=1.2,Hh=1.3,rr=.42,n=3.4)=>{const p=pn(x,z,n)-R+rr,q=abs(y-1.3)-Hh+rr;return hypot(max(p,0),max(q,0))+min(max(p,q),0)-rr};
part("head",.035,[-1.4,-.2,-1.4],[1.4,2.8,1.4],(x,y,z)=>headS(x,y,z));
part("hair",.03,[-2.05,-.2,-2.0],[2.05,3.8,2.0],(x,y,z)=>{
 // fringe band
 const by=2.3-(z>0?.36:.06)*min(x*x,1.7)*(z>0?.62:1)+.03*x,br=pn(x,z+.05,2.9);const bq=abs(br-1.27)-.09,bh=abs(y-by)-.22-.05*cos(x*1.2);let band=hypot(max(bq,0),max(bh,0))+min(max(bq,bh),0)-.13;
 band-=.012*sin((y-by)*9+x*2)*ss(1.2,1.5,br);
 // swoosh volume with grooves flowing left -> top -> right
 const sx=x-.02,yy=y-(2.52+.1*cos(x*1.3+.6)-.06*x),top0=ell(sx,yy-.04,z-.02,1.68,.7,1.68);
 let q=0;if(top0<.5){const cx=1.15,cy=1.5,r=hypot((x-cx)*.95,(y-cy)*1.25),w=.22*sin(z*2.1+x*1.2)+.12*sin(x*3.1-z*1.4);q=r*7.2+w*3+z*1.3}
 const g=pow(abs(sin(q)),.8),top=top0-.075*g*ss(2.1,2.55,y)-.05*pow(abs(sin(q*2.6+1)),.6)*ss(2.1,2.55,y);
 // side tufts
 const ax=abs(x),gr=.035*pow(abs(sin((y*1.1+z*2.4)*7)),.6);
 let tf=capA(ax,y,z,[1.36,2.3,.35],[1.66,1.42,.62],.38,.05)-gr;tf=U(tf,capA(ax,y,z,[1.45,2.4,-.2],[1.5,1.45,-.1],.36,.08)-gr,.12);
 // back
 let bk=ell(x,y-1.25,z+.62,1.46,1.8,.92)-.02*pow(abs(sin(atan2(x,-z-.2)*9+y*.6)),.6);bk=max(bk,z-.15+.4*ss(1.2,2.2,y)*-1);
 let d=U(top,band,.3);d=U(d,tf,.24);d=U(d,bk,.15);
 d=max(d,-headS(x,y,z,1.17));return d});
part("torso",.045,[-2.4,-.5,-1.7],[2.4,5.5,1.7],(x,y,z)=>{const w=mix(1.86,2.05,ss(1.6,4.6,y))-.1*Math.exp(-pow((y-1.6)/1.1,2)),dp=mix(1.12,1.18,ss(0,4,y));
 const p=pow(pow(abs(x)/w,4.2)+pow(abs(z)/dp,4.2),1/4.2);let d=(p-1)*mix(dp,w,.35);const top=y-(4.95-.1*x*x);d=I(d,top,.7);d=max(d,-.12-y);
 d-=.05*Math.exp(-pow((y-.05)/.16,2));return d*.8});

// hands (origin wrist, fingers towards -y, palm faces +z, thumb on +x)
const hand=(pose)=>(x,y,z)=>{let d=box(x,y+.62,z,.5,.5,.24,.2);d=U(d,cap(x,y,z,0,.25,0,0,-.3,0,.36,.36),.25);
 const fg=[[-.38,.46,.17],[-.13,.56,.18],[.13,.54,.18],[.38,.46,.165]];
 fg.forEach(([fx,l,r],i)=>{let p=[fx,-1.02,0],a=pose.base[i]??0,sp=(pose.spread??0)*(fx);let q=1e9;for(let s=0;s<3;s++){const L=l*[1,.8,.62][s];const n=[p[0]+sp*L*.9,p[1]-cos(a)*L,p[2]+sin(a)*L];q=min(q,capA(x,y,z,p,n,r*(1-.05*s),r*(.95-.06*s)));p=n;a+=pose.curl[i]??pose.curl[0]}d=U(d,q,.1)});
 const t=pose.thumb;d=U(d,capA(x,y,z,[.36,-.35,.05],t[0],.21,.2),.14);d=U(d,capA(x,y,z,t[0],t[1],.2,.17),.06);return d};
const HP={relax:{base:[.35,.35,.35,.4],curl:[.4],thumb:[[.66,-.72,.22],[.62,-1.1,.36]]},open:{base:[-.05,-.05,-.05,-.05],curl:[.1],spread:.55,thumb:[[.85,-.68,.12],[1.12,-1.02,.16]]},
 cup:{base:[.45,.4,.38,.42],curl:[.5],thumb:[[.8,-.6,.32],[.82,-.92,.62]]},fist:{base:[1.1,1.1,1.1,1.1],curl:[1.25],thumb:[[.52,-.72,.42],[.18,-.86,.62]]},beck:{base:[.9,.8,.7,1.0],curl:[.55],thumb:[[.72,-.62,.3],[.7,-.95,.55]]}};
for(const k in HP)part("hand_"+k,.032,[-1.2,-2.9,-1],[1.6,.7,1.8],hand(HP[k]));
for(let i=0;i<=12;i++){const k=i/10,A=HP.relax,B=HP.cup,L=(a,b)=>a+(b-a)*k;part("hand_rc"+i,.032,[-1.2,-2.9,-1],[1.6,.7,1.8],hand({base:A.base.map((v,j)=>L(v,B.base[j])),curl:[L(A.curl[0],B.curl[0])],thumb:A.thumb.map((v,j)=>v.map((w,q)=>L(w,B.thumb[j][q])))}))}

part("thigh2",.045,[-1.3,-3.6,-1.3],[1.3,1.4,1.3],(x,y,z)=>cap(x,y,z,0,.1,0,.02,-2.35,0,1.0,.9)-.03*sin(y*3+1)*ss(.2,-1,y));
part("shin",.045,[-1.3,-3,-1.3],[1.3,.7,1.3],(x,y,z)=>cap(x,y,z,0,-.05,0,0,-2.0,0,.92,.84)-.05*sin(y*4.4+.5)-.03*cos(y*9+z));
part("boot",.045,[-1.6,-1.5,-1.9],[1.6,1.6,2.7],(x,y,z)=>{let d=ell(x,y+.62,z-.85,1.02,.82,1.45);d=U(d,cap(x,y,z,0,-.5,-.1,0,.55,-.12,.95,.98),.4);d=max(d,-y-1.02);
 const fl=max(abs(hypot(x,z+.12)-(1.12+.22*ss(.2,1,y)))-.1,abs(y-.55-.25*cos(atan2(x,z)*2))-.45)-.03;d=U(d,fl,.12);
 const sole=max(max(ell(x,(y+1.05)*.55,z-.75,1.1,.5,1.62),y+.86),-y-1.24);const so2=max(max(hypot(x,z+.1)-1.08,y+.86),-y-1.24);return min(d,min(sole,so2)-.02)},(x,y,z)=>y<-.86?[.03,.015,.01,1]:[.085,.038,.022,1]);

// ---------- multi-colour parts: fn returns [[distance,[r,g,b,flag]],...]; flags: 1 cloth 2 gold 3 leather 4 gloss enamel 5 matte
const multi=(n,h,lo,hi,fn)=>part(n,h,lo,hi,(x,y,z)=>{let m=9;for(const c of fn(x,y,z))if(c[0]<m)m=c[0];return m},(x,y,z)=>{const L=fn(x,y,z);let m=9,k=null,m2=9,k2=null;for(const c of L)if(c[0]<m){m=c[0];k=c[1]}for(const c of L)if(c[1]!==k&&c[0]<m2){m2=c[0];k2=c[1]}if(!k2)return k;const b=.5*(1-Math.min(1,(m2-m)/(h*1.1)));return k.map((v,i)=>v+(k2[i]-v)*b)});
const chain=(x,y,z,P,k=.06)=>{let d=9;for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i];const q=cap(x,y,z,a[0],a[1],a[2],b[0],b[1],b[2],a[3],b[3]);d=i>1?U(d,q,k):q}return d};
const GO=[.86,.5,.09,2],EN=[.012,.015,.036,4],RD=[.55,.008,.02,4],WH=[.6,.56,.47,1],CR=[.62,.5,.28,1],LE=[.115,.042,.02,3],SKP=[.3,.098,.04,5];
const spk=(x,y,n)=>{const a=atan2(x,y)/(2*PI/n);return abs(a-Math.round(a))*2};

part("pHair",.035,[-1.6,-.2,-1.6],[1.6,2.7,1.2],(x,y,z)=>{let d=max(headS(x,y,z,1.285,1.36,.42)-.03*pow(abs(sin(x*5+z*5)),.6),-headS(x,y,z,1.17));const lo=mix(.45,1.5,ss(-.55,.55,z))+.12*abs(sin(x*7+z*6));return max(max(d,lo-y),max(z-.62,y-2.45))});

for(const x0 of[0])multi("pUpper",.04,[-1.4,-3,-1.5],[1.9,1.3,1.5],(x,y,z)=>[[U(ell(x-.1,y+.3,z,1.03,1.14,1.05),ell(x-.36,y+1.5,z-.02,.84,1.0,.86),.5)-.03*sin(x*3+y*2.6)*sin(z*3+y),WH],[tor(x-.38,y+1.85,z,.7,.2)-.03*cos(atan2(x-.38,z)*22),CR]]);
multi("pFore",.034,[-1.2,-2.6,-1.3],[1.3,1,1.3],(x,y,z)=>{const r=hypot(x+.04,z),bR=mix(.58,.7,ss(-.9,-1.75,y));return[[U(ell(x,y+.05,z,.7,.74,.72),cap(x,y,z,0,-.4,0,-.04,-1.3,0,.66,.55),.3),[.5,.47,.41,1]],[max(abs(r-bR)-.07,abs(y+1.32)-.44)-.03,[.27,.085,.03,3]],[hypot(r-bR,y+.88)-.11,CR],[hypot(r-bR,y+1.76)-.07,[.36,.12,.035,3]],[max(abs(r-bR-.1)-.02,abs(y+1.5)-.035+max(0,sin(atan2(x,z)*16)*-.2)),[1.0,.42,.1,1]]]});

multi("wBeard",.026,[-1.8,-2.5,-1.2],[1.8,2.2,2.3],(x,y,z)=>{const ax=abs(x),W=.345,k=x/W,ki=Math.round(k),gr=abs(k-ki)*2,z0=1.45-.27*ax*ax+.07*sin((y+.4)*1.3),hw=1.32-.42*ss(.1,-1.1,y);
 let d=box(x,y+.36+.035*sin(ki*2.4),z-z0,hw,.74,.13,.12)+.075*gr*gr*gr-.022;
 for(const[lx,by,r]of[[-1.04,-1.3,.2],[-.69,-1.72,.22],[-.345,-1.95,.22],[0,-2.28,.23],[.345,-2.02,.22],[.69,-1.66,.22],[1.04,-1.36,.2]]){const z1=1.45-.27*lx*lx;d=U(d,chain(x,y,z,[[lx,-.55,z1,r*.8],[lx*.8,-1.0,z1+.02,r],[lx*.64,(by-1.0)/2-.05,z1+.02,r*.66],[lx*.52,by,z1-.05,.015]],.08),.035)}
 const sd=chain(ax,y,z,[[1.2,1.95,-.1,.12],[1.25,1.2,.02,.17],[1.24,.4,.42,.24]],.1),s2=chain(ax,y,z,[[1.2,2.0,-.45,.16],[1.28,1.0,-.35,.2],[1.26,0,-.05,.27],[1.12,-.8,.45,.16]],.1);d=U(U(d,sd,.06),s2,.06);d=max(d,-(headS(x,y,z,1.14)));
 const ring=(cx,cy,cz,r)=>box(ax-cx,y-cy,z-cz,r,.13,.24,.05);return[[d,[1,1,1,0]],[ring(.5,-1.13,1.4,.2),GO],[ring(0,-1.56,1.46,.18),GO]]});
part("wMust",.026,[-.3,-.2,.3],[1.75,1.6,1.9],(x,y,z)=>chain(x,y,z,[[.16,.86,1.36,.13],[.38,.87,1.38,.21],[.74,.74,1.32,.25],[1.03,.5,1.18,.21],[1.24,.1,.98,.05]],.13)-.0035*sin((y+.42*pow(max(0,x),2.2))*46));
part("wBrow",.022,[-.25,-.35,-.4],[1.25,.4,.35],(x,y,z)=>chain(x,y,z,[[.06,0,.06,.1],[.45,.05,.03,.16],[.8,.03,-.1,.115],[1.04,-.01,-.24,.02]],.1));
multi("wTorso",.032,[-2.9,-.7,-2],[2.9,4.9,2.2],(x,y,z)=>{y=y>0?y/.85:y;const ax=abs(x),w=mix(2.0,2.3,ss(1.2,4.2,y)),dp=mix(1.3,1.45,ss(0,4,y)),p=pow(pow(ax/w,3.6)+pow(abs(z)/dp,3.6),1/3.6);const b=max(I((p-1)*dp,y-(5.0-.12*x*x),.6),-.45-y)*.85;const ln=(v,wd=.075)=>max(abs(b)-.1,abs(v)-wd)-.02,st=hypot(x,y-.62),R=mix(.5,.27,spk(x,y-.62,8));const fr=z>0?0:9;
 return[[b,EN],[ln((y-(2.75+.78*ax))/1.27)+(ax>2.05?9:0),GO],[ln((y-(2.35+.78*ax))/1.27,.035)+(ax>1.7||z<0?9:0),GO],[ln(y-1.08,.055),GO],[ln(y-.16,.055),GO],[max(abs(b)-.07,abs(y-.62)-.42),EN],[max(abs(st-.58)-.08,abs(z-1.45)-.17)-.02,GO],[max(st-.55,abs(z-1.42)-.12),EN],[max(st-R,abs(z-1.5)-.13)-.01,GO],[ell(x,y-.62,z-1.62,.2,.2,.13),RD],[hypot(ax-1.35,y-1.75,z-1.36)-.09,GO],[max(abs(hypot(x,z*1.1)-1.35)-.12,abs(y-4.95)-.2)-.04,GO]]});
multi("wSkirt",.045,[-2.8,-4.2,-1.9],[2.8,.4,2.2],(x,y,z)=>{const ax=abs(x),tb=box(x,y+1.8,z-1.52+.06*y,.55,1.95,.05,.03),te=max(tb-.03,.45-ax+(y<-3.6?-9:0)*0),pl=(cx,cz,ry,L)=>{const c=cos(ry),s=sin(ry),X=(ax-cx)*c-(z-cz)*s,Z=(ax-cx)*s+(z-cz)*c;const b=box(X,y+L*.5,Z,.62,L*.55,.13,.1),vv=y+L*.62-.62*abs(X);return[[b,EN],[max(b-.035,min(.55-abs(X),L*.5-abs(y+L*.5))-.0),GO],[max(max(abs(vv)-.035,abs(X)-.27),abs(Z-.14)-.05),GO],[hypot(X-.0,y+L*.93,Z-.14)-.06,GO]]};
 return[[tb,[.1,.009,.014,1]],[max(tb-.03,min(.47-ax,1.86-abs(y+1.8))),GO],...pl(1.32,1.42,.25,2.1),...pl(2.15,.35,1.25,2.0),...pl(1.3,-1.4,2.9,2.0)]});
multi("wUpper",.036,[-1.7,-3,-1.6],[2.1,1.6,1.6],(x,y,z)=>{const A=max(ell(x-.16,y+.12,z,1.5,1.05,1.32),-(y+.4)),B=max(ell(x-.2,y+.62,z,1.27,.92,1.14),-(y+1.05));return[[cap(x,y,z,.15,-.5,0,.36,-1.95,0,.82,.76),EN],[A,EN],[B,EN],[max(abs(ell(x-.16,y+.12,z,1.52,1.07,1.34))-.05,abs(y+.37)-.06)-.02,GO],[max(abs(ell(x-.2,y+.62,z,1.29,.94,1.16))-.05,abs(y+1.02)-.055)-.02,GO]]});

multi("wFore",.04,[-1.6,-2.8,-1.6],[1.6,1.2,1.6],(x,y,z)=>{const r=hypot(x,z),k=mix(1.12,.72,ss(.1,-1.7,y)),e=max(abs(r-k)-.09,abs(y+.75)-.95)-.03;return[[U(sph(x,y,z,.8),cap(x,y,z,0,-.3,0,0,-1.7,0,.74,.6),.2),EN],[e,EN],[max(abs(r-1.16)-.06,abs(y-.2)-.07)-.03,GO],[max(abs(r-.76)-.07,abs(y+1.72)-.08)-.03,GO],[max(abs(r-mix(1.12,.72,ss(.1,-1.7,y))-.1)-.02,abs(y+.75+.5*cos(atan2(x,z)*2))-.045),GO]]});
const wh=(pose)=>{const f=hand(pose);return(x,y,z)=>{const r=hypot(x,z*1.1);return[[f(x,y,z)-.07-.02*(abs(sin((y+.1)*7))>.9&&y<-1?1:0),EN],[max(abs(r-(.62+.16*ss(-.2,.35,y)))-.06,abs(y-.05)-.34)-.02,EN],[max(abs(r-.8)-.05,abs(y-.38)-.05)-.02,GO],[max(abs(x)-.3,max(abs(y+.55)-.28,abs(z+.33)-.06))-.03,GO]]}};
for(const k of["fist","relax","open"])multi("wHand_"+k,.036,[-1.3,-3,-1.2],[1.8,.8,2.0],wh(HP[k]));
multi("wGrip",.036,[-1.3,-2.6,-1.2],[1.8,.8,2.2],wh({base:[1.15,1.15,1.15,1.15],curl:[1.2],thumb:[[.6,-.8,.5],[.25,-.95,.95]]}));
multi("wLeg",.05,[-1.4,-3,-1.5],[1.6,1,1.7],(x,y,z)=>[[cap(x,y,z,0,.1,0,.02,-2.35,0,1.02,.9),EN],[max(ell(x,y+2.4,z-.4,.78,.8,.8),-z+.2),EN],[max(abs(ell(x,y+2.4,z-.4,.8,.82,.82))-.05,abs(y+1.9)-.06)-.02,GO]]);
multi("wShin",.04,[-1.6,-3.5,-1.6],[1.6,1.0,2.7],(x,y,z)=>[[box(x,y-.12,z-.98,.66,.6,.14,.2),EN],[max(hypot(x,y-.12)-mix(.36,.19,spk(x,y-.12,8)),abs(z-1.16)-.05)-.01,GO],[max(abs(box(x,y-.12,z-.98,.66,.6,.14,.2))-.03,abs(z-1.0)-.05),GO],[U(cap(x,y,z,0,-.05,0,0,-1.9,0,.92,.88),max(ell(x,y+2.6,z-.75,1.05,.75,1.6),-y-3.05),.3),EN],[max(abs(hypot(x,z)-.95)-.08,abs(y+.75)-.06)-.03,GO],[max(abs(hypot(x,z)-.95)-.08,abs(y+1.75)-.06)-.03,GO]]);

for(const q of[0])part("hand_point",.032,[-1.2,-2.9,-1],[1.6,.7,1.8],hand({base:[1.15,1.1,1.05,-.02],curl:[1.2,1.2,1.2,.03],thumb:[[.6,-.72,.42],[.15,-.95,.66]]}));
// ---------- rocks / snow chunks
for(let i=0;i<4;i++){const N=[];let s=i*7.7+1;const r=()=>(s=(s*16807+11)%2147483647,((sin(s*12.9898)*43758.5453)%1+1)%1);for(let k=0;k<11;k++){const a=r()*6.283,b=Math.acos(2*r()-1);N.push([sin(b)*cos(a),cos(b),sin(b)*sin(a),.55+.4*r()])}
 part("rock"+i,.07,[-1.3,-1.3,-1.3],[1.3,1.3,1.3],(x,y,z)=>{let d=-9;for(const n of N)d=I(-(-d)===-9?-9:d,x*n[0]+y*n[1]+z*n[2]-n[3],.06);return max(d,sph(x,y,z,1.1))+.03*noise(x*3,y*3,z*3)})}

export default P;
part("hand_flick",.032,[-1.2,-2.9,-1],[1.6,.7,1.8],(x,y,z)=>{let d=box(x,y+.55,z,.52,.6,.34,.26);d=U(d,cap(x,y,z,0,.5,0,0,-.3,0,.42,.44),.3);d=U(d,cap(x,y,z,.3,-1.0,.05,.32,-1.75,.18,.3,.28),.16);d=U(d,cap(x,y,z,.32,-1.75,.18,.24,-2.3,.55,.28,.25),.12);for(let i=0;i<3;i++)d=U(d,cap(x,y,z,-.42+.27*i,-1.1,.12,-.4+.27*i,-1.12,.62,.24,.22),.06);return U(d,cap(x,y,z,.5,-.45,.35,.12,-1.0,.86,.24,.22),.08)});

// every file parts_<name>.mjs next to this one is added by itself
const{readdirSync}=await import("fs");for(const f of readdirSync(new URL(".",import.meta.url)).filter(f=>/^parts_.+\.mjs$/.test(f)))(await import("./"+f)).default(P,{part,multi,chain,headS,hand,capA});
