// tiny SDF modelling kit + surface-nets mesher
export const {abs,min,max,sqrt,sin,cos,hypot,PI,floor,pow,exp,atan2}=Math;
export const cl=(x,a=0,b=1)=>x<a?a:x>b?b:x, mix=(a,b,t)=>a+(b-a)*t, ss=(a,b,x)=>{x=cl((x-a)/(b-a));return x*x*(3-2*x)};
export const U=(a,b,k)=>{const h=max(k-abs(a-b),0)/k;return min(a,b)-h*h*k*.25}, S=(a,b,k)=>-U(-a,b,k), I=(a,b,k)=>-U(-a,-b,k);
export const sph=(x,y,z,r)=>hypot(x,y,z)-r;
export const ell=(x,y,z,a,b,c)=>{const k0=hypot(x/a,y/b,z/c),k1=hypot(x/(a*a),y/(b*b),z/(c*c));return k1<1e-9?-min(a,b,c):k0*(k0-1)/k1};
export const box=(x,y,z,a,b,c,r)=>{const p=abs(x)-a+r,q=abs(y)-b+r,s=abs(z)-c+r;return hypot(max(p,0),max(q,0),max(s,0))+min(max(p,q,s),0)-r};
export const cap=(x,y,z,ax,ay,az,bx,by,bz,r1,r2=r1)=>{const dx=bx-ax,dy=by-ay,dz=bz-az,px=x-ax,py=y-ay,pz=z-az,t=cl((px*dx+py*dy+pz*dz)/(dx*dx+dy*dy+dz*dz));return hypot(px-dx*t,py-dy*t,pz-dz*t)-mix(r1,r2,t)};
export const tor=(x,y,z,R,r)=>hypot(hypot(x,z)-R,y)-r;
export const cyl=(x,y,z,R,h,r)=>{const p=hypot(x,z)-R+r,q=abs(y)-h+r;return hypot(max(p,0),max(q,0))+min(max(p,q),0)-r};
export const pn=(x,z,n)=>pow(pow(abs(x),n)+pow(abs(z),n),1/n);
export const rot=(a,b,t)=>{const c=cos(t),s=sin(t);return[a*c-b*s,a*s+b*c]};
const H=(i,j,k)=>{let h=(i*374761393+j*668265263+k*2147483647)|0;h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967296};
export const noise=(x,y,z)=>{const i=floor(x),j=floor(y),k=floor(z),f=(t)=>t*t*(3-2*t),u=f(x-i),v=f(y-j),w=f(z-k);let r=0;for(let a=0;a<2;a++)for(let b=0;b<2;b++)for(let c=0;c<2;c++)r+=H(i+a,j+b,k+c)*(a?u:1-u)*(b?v:1-v)*(c?w:1-w);return r*2-1};
export function mesh(f,lo,hi,h,col){
 const n=[0,1,2].map(i=>Math.ceil((hi[i]-lo[i])/h)+1),[nx,ny,nz]=n,B=8,F=new Float32Array(nx*ny*nz).fill(9),id=(i,j,k)=>i+nx*(j+ny*k);
 const hd=B*h*.87*1.6;
 for(let K=0;K<nz;K+=B)for(let J=0;J<ny;J+=B)for(let L=0;L<nx;L+=B){const c=f(lo[0]+(L+B/2)*h,lo[1]+(J+B/2)*h,lo[2]+(K+B/2)*h);const skip=abs(c)>hd;
  for(let k=K;k<min(K+B,nz);k++)for(let j=J;j<min(J+B,ny);j++)for(let i=L;i<min(L+B,nx);i++)F[id(i,j,k)]=skip?c:f(lo[0]+i*h,lo[1]+j*h,lo[2]+k*h)}
 const V=[],N=[],C=[],T=[],vi=new Int32Array(nx*ny*nz).fill(-1),E=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]];
 for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){let m=0;const v=[];for(let q=0;q<8;q++){const d=F[id(i+(q&1),j+((q>>1)&1),k+(q>>2))];v.push(d);if(d<0)m|=1<<q}if(m===0||m===255)continue;
  let x=0,y=0,z=0,c=0;for(const[a,b]of E){if((v[a]<0)===(v[b]<0))continue;const t=v[a]/(v[a]-v[b]);x+=mix(a&1,b&1,t);y+=mix((a>>1)&1,(b>>1)&1,t);z+=mix(a>>2,b>>2,t);c++}
  let X=lo[0]+(i+x/c)*h,Y=lo[1]+(j+y/c)*h,Z=lo[2]+(k+z/c)*h,gx,gy,gz;const e=h*.35;
  for(let it=0;it<3;it++){gx=f(X+e,Y,Z)-f(X-e,Y,Z);gy=f(X,Y+e,Z)-f(X,Y-e,Z);gz=f(X,Y,Z+e)-f(X,Y,Z-e);const g=hypot(gx,gy,gz)||1e-9;gx/=g;gy/=g;gz/=g;if(it<2){const d=cl(f(X,Y,Z)/max(g/(2*e),.5),-h*.5,h*.5);X-=gx*d;Y-=gy*d;Z-=gz*d}}
  vi[id(i,j,k)]=V.length/3;V.push(X,Y,Z);N.push(gx,gy,gz);const q=col?col(X,Y,Z,gx,gy,gz):[1,1,1,0];C.push(...q)}
 const quad=(a,b,c,d,s)=>{if(s)T.push(a,b,c,a,c,d);else T.push(a,c,b,a,d,c)};
 for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){const s=F[id(i,j,k)]<0;
  if(s!==(F[id(i+1,j,k)]<0))quad(vi[id(i,j-1,k-1)],vi[id(i,j,k-1)],vi[id(i,j,k)],vi[id(i,j-1,k)],s);
  if(s!==(F[id(i,j+1,k)]<0))quad(vi[id(i-1,j,k-1)],vi[id(i-1,j,k)],vi[id(i,j,k)],vi[id(i,j,k-1)],s);
  if(s!==(F[id(i,j,k+1)]<0))quad(vi[id(i-1,j-1,k)],vi[id(i,j-1,k)],vi[id(i,j,k)],vi[id(i-1,j,k)],s)}
 return{V:new Float32Array(V),N:new Float32Array(N),C:new Float32Array(C),T:new Uint32Array(T)}}
