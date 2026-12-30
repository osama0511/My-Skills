// node sound.mjs sound.json out/sound.wav     voices + effects + song -> out/sound.wav, and the same without the song -> out/sound_no-song.wav (both -14 LUFS)
// The song comes in by itself (song.mjs): file from music/, a drop on every big hit, calm parts under the talking. "music":{"hits":[17.2,31.7]} names the big hits, "music":false = none, "music":{"file","cuts"} = placed by hand
// see sound.example.json. Times are seconds in the finished film (after slow motion: node slow.mjs)
import fs from"fs";import path from"path";import{spawnSync}from"child_process";import{ffmpeg}from"./tools.mjs";import{findSong,analyse,plan,beat,hitsOf}from"./song.mjs";
const[,,cfg,out]=process.argv,C=JSON.parse(fs.readFileSync(cfg,"utf8")),dir=path.dirname(cfg),FF=ffmpeg(),SR=48000,N=Math.round(C.length*SR),{sin,cos,exp,abs,min,max,PI,pow,tanh,sqrt}=Math;
let sd=12345;const rn=()=>(sd=(sd*16807)%2147483647)/1073741823.5-1;const bus=()=>[new Float32Array(N),new Float32Array(N)],VO=bus(),FX=bus(),MU=bus();
const T=d=>new Float32Array(Math.max(1,Math.round(d*SR)));
// filters
const biq=(x,type,f,q=.7)=>{const y=new Float32Array(x.length);let x1=0,x2=0,y1=0,y2=0,c=null;const co=f=>{const w=2*PI*min(f,SR*.45)/SR,a=sin(w)/(2*q),k=cos(w);const b=type==="low"?[(1-k)/2,1-k,(1-k)/2]:type==="high"?[(1+k)/2,-1-k,(1+k)/2]:[a,0,-a];return[...b,1+a,-2*k,1-a]};if(typeof f==="number")c=co(f);
 for(let i=0;i<x.length;i++){if(typeof f!=="number"&&i%64===0)c=co(f(i/x.length));const v=(c[0]*x[i]+c[1]*x1+c[2]*x2-c[4]*y1-c[5]*y2)/c[3];x2=x1;x1=x[i];y2=y1;y1=v;y[i]=v}return y};
const low=(x,f,q)=>biq(x,"low",f,q),high=(x,f,q)=>biq(x,"high",f,q),band=(x,f,q)=>biq(x,"band",f,q);
const noise=(d,env)=>{const x=T(d);for(let i=0;i<x.length;i++)x[i]=rn()*env(i/SR,i/x.length);return x},tone=(d,f,env)=>{const x=T(d);let p=0;for(let i=0;i<x.length;i++){const t=i/SR;p+=2*PI*(typeof f==="number"?f:f(t,i/x.length))/SR;x[i]=sin(p)*env(t,i/x.length)}return x};
const sum=(...L)=>{const y=new Float32Array(max(...L.map(l=>l[0].length+Math.round((l[2]??0)*SR))));for(const[x,g=1,at=0]of L){const o=Math.round(at*SR);for(let i=0;i<x.length;i++)y[i+o]+=x[i]*g}return y},norm=x=>{let m=1e-9;for(const v of x)m=max(m,abs(v));return x.map(v=>v/m)};
const dec=k=>t=>exp(-t/k),swell=(t,u)=>sin(PI*min(1,u))**2;
const S={
 boom:o=>sum([tone(o.len??1.6,t=>34+70*exp(-t*18),dec((o.len??1.6)/3.2))],[low(noise(.5,dec(.09)),300),.5]),
 hit:()=>sum([tone(.5,t=>48+150*exp(-t*40),dec(.10))],[band(noise(.18,dec(.03)),1800,.6),.7],[high(noise(.05,dec(.008)),4000),.6]),
 crash:o=>sum([band(noise(o.len??1.4,dec((o.len??1.4)/4)),2600,.4)],[low(noise(o.len??1.4,dec((o.len??1.4)/3)),500),.9]),
 rumble:o=>low(noise(o.len??2.5,(t,u)=>swell(t,pow(u,.5))),130,1.0),
 whoosh:o=>band(noise(o.len??.6,(t,u)=>swell(t,u)),u=>300+2600*sin(PI*u)**2,.8),
 riser:o=>sum([band(noise(o.len??1.2,(t,u)=>u*u*(u<.985?1:0)),u=>400+5200*u*u,1.4)],[tone(o.len??1.2,(t,u)=>120+520*u*u,(t,u)=>.35*u*u*(u<.985?1:0))]),
 wind:o=>band(noise(o.len??4,(t,u)=>min(1,u*5,(1-u)*4)*(.7+.3*sin(t*2.1)*sin(t*.9+1))),u=>520+240*sin(u*9),.7),
 fire:o=>sum([low(noise(o.len??3,(t,u)=>min(1,u*8,(1-u)*5)*(.6+.4*abs(sin(t*7.3)*sin(t*3.1)))),420)],[crackle(o.len??3,28),.5]),
 crack:()=>sum([high(noise(.22,t=>exp(-t/.018)+.5*exp(-abs(t-.06)/.006)+.35*exp(-abs(t-.11)/.005)),1500)],[tone(.15,t=>180*exp(-t*12),dec(.04)),.5]),
 glass:()=>sum(...Array.from({length:22},(_,i)=>[tone(.5,2200+5200*abs(rn()),dec(.05+.1*abs(rn()))),.25+.3*abs(rn()),i*.022*abs(rn())+i*.012]),[high(noise(.2,dec(.03)),5000),.6]),
 sparkle:o=>sum(...Array.from({length:14},(_,i)=>[tone(.5,2600*pow(2,Math.floor(5*abs(rn()))/5+.2*(i%3)),dec(.09)),.3,i*(o.len??1)/14])),
 ring:o=>sum(...[1,2.76,5.4,8.9].map((k,i)=>[tone(o.len??2.2,(o.freq??620)*k,dec((o.len??2.2)/(3+2*i))),1/(1+i)])),
 step:()=>sum([tone(.2,t=>62+60*exp(-t*50),dec(.045))],[band(noise(.16,dec(.035)),900,.7),.45]),
 cloth:()=>band(noise(.34,(t,u)=>swell(t,pow(u,.6))*(.6+.4*sin(t*90))),1500,.5),
 heart:()=>sum([tone(.28,t=>46+34*exp(-t*26),dec(.07))],[tone(.28,t=>42+30*exp(-t*26),dec(.07)),.7,.24]),
 tick:()=>sum([band(noise(.05,dec(.007)),2400,1.2)],[tone(.08,820,dec(.014)),.5]),
 splat:()=>low(noise(.3,t=>exp(-t/.05)*(1+.6*sin(t*160))),1100,1.1),
 birds:o=>sum(...Array.from({length:Math.ceil((o.len??3)*2.2)},(_,i)=>[tone(.13,t=>3300+900*sin(t*60+i)+700*abs(rn()*0),(t,u)=>swell(t,u)*.5),.35+.4*abs(rn()),abs(rn())*max(.1,(o.len??3)-.2)])),
 // body and ice: snore (len), inhale (len), sneeze, freeze (len, ice grows), pop
 snore:o=>sum([band(noise(o.len??.95,(t,u)=>swell(t,pow(u,.7))*pow(.5+.5*sin(2*PI*27*t),2)),430,1.2)],[tone(o.len??.95,t=>74+6*sin(t*9),(t,u)=>swell(t,pow(u,.7))*pow(.5+.5*sin(2*PI*27*t),2)),.35]),
 inhale:o=>band(noise(o.len??.5,(t,u)=>pow(u,1.4)*(u<.94?1:(1-u)/.06)),u=>700+1500*u,1.3),
 sneeze:()=>sum([high(noise(.05,dec(.012)),3500),.8],[band(noise(.34,t=>min(1,t/.012)*exp(-t/.12)),u=>4300-2400*u,.9),1.6],[low(noise(.4,dec(.08)),700),.8],[tone(.34,t=>250-240*t,t=>min(1,t/.03)*exp(-t/.11)),.45]),
 freeze:o=>{const d=o.len??1.5;return sum([high(crackle(d,170),2200),1],...Array.from({length:Math.round(d*26)},(_,i)=>[tone(.22,1800+4200*abs(rn()),dec(.03+.05*abs(rn()))),.10+.12*abs(rn()),d*pow(abs(rn()),.8)*.9]),[band(noise(d,(t,u)=>u*(1-pow(u,8))),u=>900+3800*u,2.2),.35])},
 pop:()=>tone(.07,t=>420+9000*t,dec(.018)),
};
function crackle(d,k){const x=T(d);for(let i=0;i<d*k;i++){const a=Math.floor(abs(rn())*(x.length-400)),g=abs(rn());for(let j=0;j<300;j++)x[a+j]+=g*rn()*exp(-j/40)}return high(x,1200)}
const load=(f,af)=>{const p=path.resolve(dir,f);if(!fs.existsSync(p))throw Error("file not found: "+p);const r=spawnSync(FF,["-v","error","-i",p,"-ac","2","-ar",""+SR,...(af?["-af",af]:[]),"-f","f32le","-"],{maxBuffer:512*1024*1024}).stdout,x=new Float32Array(r.buffer.slice(r.byteOffset,r.byteOffset+r.length)),n=x.length>>1,L=new Float32Array(n),R=new Float32Array(n);for(let i=0;i<n;i++){L[i]=x[2*i];R[i]=x[2*i+1]}return[L,R]};
const put=(b,[L,R],at,g=1,pan=0)=>{const o=Math.round(at*SR),gl=g*min(1,1-pan),gr=g*min(1,1+pan);for(let i=max(0,-o);i<L.length&&i+o<N;i++){b[0][i+o]+=L[i]*gl;b[1][i+o]+=R[i]*gr}};
const fade=(x,a=.005,b=.03)=>{const n=x.length,i=min(n>>1,a*SR|0),o=min(n>>1,b*SR|0);for(let k=0;k<i;k++)x[k]*=k/i;for(let k=0;k<o;k++)x[n-1-k]*=k/o;return x};
// room: comb + allpass reverb. small = talk, hall = shout, giant = very big voice
const ROOM={none:[0,0],small:[.14,.55],hall:[.32,.80],giant:[.50,.89]};const rev=(x,k,off)=>{const y=new Float32Array(x.length+SR*2.2|0);for(const d of[1557,1617,1491,1422,1277,1356].map(v=>v+off)){const b=new Float32Array(d);let p=0,l=0;for(let i=0;i<y.length;i++){const o=b[p];l=o*.7+l*.3;b[p]=(x[i]??0)+l*k;y[i]+=o/6;p=(p+1)%d}}for(const d of[225,556,441]){const b=new Float32Array(d+off);let p=0;for(let i=0;i<y.length;i++){const o=b[p],v=y[i]+o*.5;b[p]=v;y[i]=o-v*.5;p=(p+1)%b.length}}return y};
for(const v of C.voices??[]){const p=v.pitch??1,s=(v.speed??1)/p,af=[p!==1?`asetrate=${SR}*${p},aresample=${SR}`:"",abs(s-1)>.001?`atempo=${s}`:""].filter(Boolean).join(",");let[L,R]=load(v.file,p!==1?`aresample=${SR},`+af:af);const k=v.speed??1,a=(v.from??0)/k*SR|0,z=v.to?v.to/k*SR|0:L.length;L=fade(L.slice(a,z));R=fade(R.slice(a,z));
 let e=0,c=0;for(const q of L)if(abs(q)>.01){e+=q*q;c++}const g=(v.gain??1)*.16/(sqrt(e/max(1,c))||1);put(VO,[L,R],v.at,g,v.pan??0);const[m,f]=ROOM[v.room??"small"]??ROOM.small;if(m)put(VO,[rev(L,f,0),rev(R,f,23)],v.at,g*m,0);console.log("voice",v.file,v.at.toFixed(2),"-",(v.at+L.length/SR).toFixed(2))}
for(const f of C.fx??[]){const w=f.world===false?null:1,b=f.dry?VO:FX;if(f.file){let[L,R]=load(f.file);const a=(f.from??0)*SR|0,z=f.len?a+f.len*SR|0:L.length;put(b,[fade(L.slice(a,z)),fade(R.slice(a,z))],f.at,(f.gain??.5),f.pan??0);continue}if(!S[f.do])throw Error("no effect called "+f.do+". There are: "+Object.keys(S).join(" "));const x=norm(fade(S[f.do](f),.002,.02));put(b,[x,x],f.at,(f.gain??.5)*.8,f.pan??0);if(f.echo){const r=rev(x,.84,0),q=rev(x,.84,23);put(b,[r,q],f.at,(f.gain??.5)*f.echo)}}
let AUTO=false;if(C.music!==false&&!C.music?.cuts){AUTO=true;const f=C.music?.file?path.resolve(dir,C.music.file):findSong(),S=f?load(f):beat(SR),A=analyse(S,SR);console.log(f?"song: "+f:"NO SONG FILE: own beat used. Put Aura Eyes into music/ and run this again");
 // level: the drop is as loud as a voice line. Deep bass a little down, it belongs to the hits
 let e=0,k=0;const d=[...A.drops].sort((a,b)=>b.s-a.s)[0],b=band(S[0],700,.5);for(let i=d.at*SR|0;i<min(b.length,(d.at+3)*SR);i++){e+=b[i]**2;k++}const g=.115/(sqrt(e/max(1,k))||1);for(const ch of S){let l=0;const q=1-exp(-2*PI*78/SR);for(let i=0;i<ch.length;i++){l+=(ch[i]-l)*q;ch[i]=(ch[i]-l*.6)*g}}
 for(const c of plan(C,A)){const a=max(0,c.from*SR|0),z=min(S[0].length,a+c.len*SR|0);put(MU,[fade(S[0].slice(a,z),c.fi,c.fo),fade(S[1].slice(a,z),c.fi,c.fo)],c.at+max(0,-c.from),pow(10,c.db/20)*(C.music?.gain??1));console.log("song  film",c.at.toFixed(2),"-",(c.at+c.len).toFixed(2)," song",c.from.toFixed(2),(c.db>0?"+":"")+c.db+" dB",c.what)}}
else if(C.music?.cuts)for(const c of C.music.cuts){let[L,R]=load(C.music.file);const a=c.from*SR|0,z=a+c.len*SR|0;put(MU,[fade(L.slice(a,z),.01,.03),fade(R.slice(a,z),.01,.03)],c.at,(c.gain??1)*(C.music.gain??.5))}
// slow motion: world and music go dull and quiet, full again exactly at the end of the range
const SL=C.slow??[],keep=new Float32Array(N).fill(1);for(const[a,b]of SL)for(let i=max(0,a*SR|0);i<min(N,b*SR|0);i++){const t=i/SR;keep[i]=1-min(1,(t-a)/.25,max(0,(b-t)/.008))}
for(const b of[FX,MU])for(const ch of b){const d=low(low(ch,500),500);for(let i=0;i<N;i++)ch[i]=ch[i]*keep[i]+d[i]*(1-keep[i])*.8}
// music and world step back while somebody speaks
const du=new Float32Array(N);{let e=0;for(let i=0;i<N;i++){const v=max(abs(VO[0][i]),abs(VO[1][i]));e=v>e?e+(v-e)*.004:e*(1-1/(SR*.22));du[i]=1/(1+min(1,e*9)*(C.duck??1.1))}}
const deep=AUTO?1.4:1; // the song goes further down under a voice than the world does
const IN=["-f","f32le","-ar",""+SR,"-ac","2","-i","-"];fs.mkdirSync(path.dirname(path.resolve(out)),{recursive:true});function master(out,mu){const o=Buffer.alloc(N*8);for(let i=0;i<N;i++)for(const c of[0,1])o.writeFloatLE(tanh((VO[c][i]+FX[c][i]*(.55+.45*du[i])+mu*MU[c][i]*pow(du[i],deep))*.9),(2*i+c)*4);
 const m=spawnSync(FF,["-hide_banner",...IN,"-af","ebur128","-f","null","-"],{input:o,maxBuffer:1<<28}).stderr.toString(),I=+[...m.matchAll(/I:\s+(-?[\d.]+) LUFS/g)].at(-1)[1];
 let g=(C.lufs??-14)-I,L2=0;for(let k=0;k<6;k++){spawnSync(FF,["-v","error","-y",...IN,"-af",`volume=${g}dB,alimiter=limit=0.72:level=0:attack=2:release=60`,"-c:a","pcm_s16le",out],{input:o});L2=+[...spawnSync(FF,["-hide_banner","-i",out,"-af","ebur128","-f","null","-"],{maxBuffer:1<<28}).stderr.toString().matchAll(/I:\s+(-?[\d.]+) LUFS/g)].at(-1)[1];if(abs(L2-(C.lufs??-14))<.4)break;g+=(C.lufs??-14)-L2}
 console.log(out,C.length+" s",L2+" LUFS")}
master(out,1);if(C.music!==false){master(out.replace(/(\.\w+)?$/,"_no-song$1"),0);const H=hitsOf(C);if(H.length)console.log("song added in the app instead? Use the version without the song and move the song there until its drop lands at "+H.at(-1).toFixed(1)+" s of the film")}
