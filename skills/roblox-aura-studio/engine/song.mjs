// the song of the reel. sound.mjs uses this by itself: finds the song file, finds its drops, and puts a drop exactly on every big hit
// node song.mjs [file]    shows which file is used and where its drops and calm parts are
import fs from"fs";import path from"path";import{spawnSync}from"child_process";import{fileURLToPath,pathToFileURL}from"url";
const HERE=path.dirname(fileURLToPath(import.meta.url)),{min,max,log10,sqrt,abs,PI,sin,exp,pow,tanh}=Math;
// places: music/ next to engine/, then the music/ folder of the skill (put the song there once, every later film has it)
export function findSong(){const up=[];for(let d=HERE,i=0;i<6;i++,d=path.dirname(d))up.push(path.join(d,"music"),path.join(d,".agents","skills","roblox-aura-studio","music"),path.join(d,".agents","skills","aura-reel","music"),path.join(d,".claude","skills","aura-reel","music"));
 for(const d of up){if(!fs.existsSync(d))continue;const F=fs.readdirSync(d).filter(f=>/\.(mp3|wav|m4a|aac|flac|ogg|opus|webm)$/i.test(f)).sort((a,b)=>/aura.?eyes/i.test(b)-/aura.?eyes/i.test(a)||a.localeCompare(b));if(F.length)return path.join(d,F[0])}return null}
// drops = the beat comes in with bass after a calm part or silence. calm = quiet but not silent parts, for talking
export function analyse([L,R],SR){const h=.02*SR|0,n=L.length/h|0,E=new Float64Array(n+1),B=new Float64Array(n+1),a=1-exp(-2*PI*130/SR);let p=0,q=0;
 for(let i=0;i<n;i++){let e=0,b=0;for(let j=0;j<h;j++){const v=(L[i*h+j]+R[i*h+j])/2;p+=(v-p)*a;q+=(p-q)*a;e+=v*v;b+=q*q}E[i+1]=E[i]+e/h;B[i+1]=B[i]+b/h}
 const m=(A,s,t)=>{s=max(0,s);t=min(n,t);return t>s?(A[t]-A[s])/(t-s):0},T=m(E,0,n),TB=m(B,0,n),up=(A,t,i,x,y,k)=>log10((m(A,i,i+x)+k*t)/(m(A,i-y,i-2)+k*t)),C=[];
 for(let i=10;i<n-50;i++)C.push([i,up(B,TB,i,75,60,.02)+up(E,T,i,75,60,.02)+.6*log10((m(E,i,i+4)+.01*T)/(m(E,i-5,i)+.01*T))]);C.sort((x,y)=>y[1]-x[1]);
 const D=[];for(const[i,s]of C){if(s<max(1.2,C[0][1]*.45)||D.length>5)break;if(D.every(d=>abs(d.i-i)>150))D.push({i,s})}if(!D.length)D.push({i:C[0]?.[0]??0,s:0});
 const top=max(...D.map(d=>m(E,d.i,d.i+100))),lv=i=>10*log10((m(E,i,i+25)+1e-12)/top);
 for(const d of D){let e=d.i+50;while(e<n-25&&!(lv(e)<-6&&lv(e+12)<-6))e++;d.at=d.i*.02;d.run=(e-d.i)*.02;let s=d.i-6;while(s>0&&lv(s-25)<-4.5&&lv(s-25)>(d.i-s<70?-32:-18)&&d.i-s<250)s--;d.lead=max(0,(d.i-6-s)*.02)}
 const calm=[];for(let i=0,s=-1;i<=n;i+=5){const ok=i<n-25&&lv(i)<-4.5&&lv(i)>-18;if(ok&&s<0)s=i;if(!ok&&s>=0){const z=min(i,...D.map(d=>d.i-6).filter(x=>x>s));if((z-s)*.02>=2)calm.push([s*.02,z*.02]);s=-1}}
 if(!calm.length)calm.push([0,min(4,n*.02)]);return{drops:D.sort((x,y)=>x.at-y.at),calm,len:n*.02,top:sqrt(top)}}
// the big hits of the film: "hits" in sound.json, or the loudest booms of the effect list
export function hitsOf(C){if(C.music?.hits)return[...C.music.hits].sort((a,b)=>a-b);const H=(C.fx??[]).filter(f=>["boom","hit","crash"].includes(f.do)&&(f.gain??.5)>=.7).sort((a,b)=>(b.gain??.5)-(a.gain??.5)||a.at-b.at),o=[];for(const f of H){if(o.length<4&&o.every(t=>abs(t-f.at)>3.5))o.push(f.at)}return o.sort((a,b)=>a-b)}
// film second -> song second, gain in dB against the drop
export function plan(C,A){const L=C.length,H=hitsOf(C),D=A.drops,best=[...D].sort((a,b)=>b.s-a.s)[0],P=[],add=(at,to,from,db,what,fi=.012,fo=.012)=>{if(to-at>.15&&from+.1<A.len)P.push({at,len:min(to-at,A.len-from),from,db,what,fi,fo})};
 const rest=D.filter(d=>d!==best).sort((a,b)=>(b.lead>=2)-(a.lead>=2)||a.at-b.at),use=H.map((h,i)=>H.length>1&&i===H.length-1||!rest.length?best:rest[i%rest.length]);
 const lead=H.map((h,i)=>{const d=use[i],prev=i?H[i-1]+2.2:0;return max(prev,h-min(d.lead,3.4))}),first=H.length?lead[0]:L-.3,hook=min(5.4,first-.12);let open=min(C.music?.open??1.08,best.at);
 if(H.length&&hook>=2.6)add(0,hook,best.at-open,-5.5,"hook, first beat at "+open.toFixed(2),.001,.06);else if(!H.length)add(0,L-.3,best.at-open,-4,"no big hit in the film",.001,.8);
 let c=0;const fill=(a,b)=>{while(b-a>1.6){const[x,y]=A.calm[c++%A.calm.length],z=min(b,a+y-x);add(a,z,x,-2.5,"calm",.25,.45);a=z+.6}};
 if(H.length)fill(hook>=2.6?hook+.02:0,first-.5);
 H.forEach((h,i)=>{const d=use[i],nx=i<H.length-1?lead[i+1]:L,s=lead[i];if(h-s>.3)add(s,h-.03,d.at-(h-s),3,"build",.3,.004);
  let e=min(h+min(d.run,6.4),nx-(i<H.length-1?.35:.25));if(nx-e<1.8&&i<H.length-1)e=min(h+d.run,nx-.05);add(h-.03,e,d.at-.03,i===H.length-1?1.5:.5,"DROP on the hit at "+h.toFixed(2),.002,min(.5,(e-h)*.3));fill(e+.5,i<H.length-1?nx-.4:L-.5)});
 return P}
// no song file: a dark beat made by code (calm 0-4, drop 4, calm 12-16, drop 16), so that the film still has full sound
export function beat(SR){const N=33*SR|0,L=new Float32Array(N),R=new Float32Array(N),b=60/84,F=[36.7,36.7,29.1,32.7],CH=[[146.8,174.6,220],[146.8,174.6,220],[116.5,146.8,174.6],[130.8,164.8,196]];let sd=7;const rn=()=>(sd=(sd*16807)%2147483647)/1073741823.5-1;
 const put=(t,d,g,f,pan=0)=>{const o=t*SR|0;for(let i=0;i<d*SR&&i+o<N;i++){const v=f(i/SR)*g;L[o+i]+=v*(1-pan);R[o+i]+=v*(1+pan)}};
 for(let k=0;k<12;k++){const t=k*4*b,c=CH[k%4],on=k!==0&&k!==1&&k!==6&&k!==7;for(const f of c)for(const q of[-.004,.004]){let p=0,l=0;put(t,4*b+.3,on?.035:.075,s=>{p+=f*(1+q+.002*sin(s*5.2))/SR;const w=(p%1)*2-1;l+=(w-l)*.06;return l*min(1,s/.35,(4*b+.3-s)/.35)},q*90)}
  for(let j=0;j<8;j++)put(t+j*b/2,.9,on?.05:.07,s=>{const f=c[[0,2,1,2,0,1,2,1][j]]*2;return(sin(2*PI*f*s)+.4*sin(2*PI*f*2.76*s)*exp(-s*9))*exp(-s*4.5)},j%2?.3:-.3);
  if(on){for(const j of[0,1.5,2.5,3.25]){const f=F[k%4]*1.5;put(t+j*b,b*1.3,.42,s=>tanh(2.6*sin(2*PI*(f*s+2.2*(1-exp(-s*30)))))*exp(-s*2.6)*min(1,s/.002))}for(const j of[1,3]){let l=0;put(t+j*b,.22,.30,s=>{const v=rn();l+=(v-l)*.35;return(v-l)*exp(-s*22)})}for(let j=0;j<8;j++)put(t+j*b/2,.05,.07,s=>rn()*exp(-s*90),j%2?.25:-.25)}}return[L,R]}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){const{ffmpeg}=await import("./tools.mjs"),f=process.argv[2]??findSong();if(!f){console.log("no song yet. Put the song file (Aura Eyes) into the folder music/ of the project. Until then sound.mjs uses its own beat")}else{const r=spawnSync(ffmpeg(),["-v","error","-i",f,"-ac","2","-ar","48000","-f","f32le","-"],{maxBuffer:512*1024*1024}).stdout,x=new Float32Array(r.buffer.slice(r.byteOffset,r.byteOffset+r.length)),n=x.length>>1,L=new Float32Array(n),R=new Float32Array(n);for(let i=0;i<n;i++){L[i]=x[2*i];R[i]=x[2*i+1]}const A=analyse([L,R],48000);console.log("song:",f,A.len.toFixed(1)+" s");for(const d of A.drops)console.log("drop at",d.at.toFixed(2),"| runs",d.run.toFixed(1)+" s | build before it",d.lead.toFixed(1)+" s");for(const[a,b]of A.calm)console.log("calm",a.toFixed(1),"-",b.toFixed(1))}}
