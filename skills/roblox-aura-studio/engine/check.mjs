// node check.mjs out/draft.mp4 2,4.2,6,8     jump check. The list = planned cuts in seconds. "pops" must be empty, "jumps" only on planned hits
import{spawnSync}from"child_process";import{ffmpeg}from"./tools.mjs";const[,,f,c=""]=process.argv,cuts=new Set(c.split(",").filter(Boolean).flatMap(x=>[-1,0,1].map(k=>Math.round(x*24)+k)));
const W=92,H=164,b=spawnSync(ffmpeg(),["-v","error","-i",f,"-vf",`fps=24,scale=${W}:${H}`,"-f","rawvideo","-pix_fmt","gray","-"],{maxBuffer:512*1024*1024}).stdout,n=b.length/(W*H)|0;if(n<3){console.log("CHECK NOT POSSIBLE: no pictures in "+f+". Does the file exist, did the render finish?");process.exit(1)}
const D=(i,j)=>{let s=0;for(let k=0;k<W*H;k++)s+=Math.abs(b[i*W*H+k]-b[j*W*H+k]);return s/(W*H)};
const d=Array.from({length:n-1},(_,i)=>D(i,i+1)),pops=[],jumps=[],still=[];for(let i=1;i<n-1;i++){const m=Math.min(d[i-1],d[i]);if(m>1.2&&m>2.2*Math.max(D(i-1,i+1),.4))pops.push((i/24).toFixed(2))}
for(let i=1;i<d.length-1;i++){if(d[i]>3*Math.max(d[i-1],d[i+1],.5)&&!cuts.has(i+1))jumps.push(((i+1)/24).toFixed(2));if(d[i]<.05)still.push(((i+1)/24).toFixed(2))}
console.log(n,"frames\npops ",pops.join(" ")||"none","\njumps",jumps.join(" ")||"none","\nfrozen frames",still.length?still.slice(0,20).join(" "):"none");
