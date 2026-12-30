// SLOW MOTION. Keys = [[real time, speed], ...], speed 1 = normal, .15 = slow, 1.6 = rush before the slow part.
// Real time = seconds in the finished video. Story time = what the pose gets as ts: hair, scarf, dust, sparks and falling bits all slow down together.
export function slowMap(K,t0,t1){if(!K)return{f:t=>t,inv:t=>t,rate:()=>1,end:t1};const HZ=480,n=Math.ceil((t1-t0)*HZ),h=(t1-t0)/n,C=[t0];
 const rate=t=>{if(t<=K[0][0])return K[0][1];for(let i=1;i<K.length;i++)if(t<K[i][0]){const[a,p]=K[i-1],[b,q]=K[i],x=(t-a)/(b-a),e=x*x*(3-2*x);return p*Math.pow(q/p,e)}return K.at(-1)[1]};
 for(let i=0;i<n;i++)C.push(C[i]+rate(t0+(i+.5)*h)*h);const end=C[n];
 return{rate,end,f:t=>{const x=Math.max(0,Math.min(n-1e-6,(t-t0)/h)),i=Math.floor(x);return C[i]+(C[i+1]-C[i])*(x-i)},
  inv:s=>{if(s<=t0)return s;if(s>=end)return t1+(s-end);let a=0,b=n;while(b-a>1){const m=(a+b)>>1;C[m]<=s?a=m:b=m}return t0+(a+(s-C[a])/(C[b]-C[a]))*h}}}
