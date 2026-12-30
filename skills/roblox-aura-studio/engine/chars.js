import{THREE,V3,grp}from"./gl.js";import{limb,handQ,arm,key,nz}from"./rig.js";
const{sin,cos,PI,abs,min,max,hypot,sqrt,pow}=Math;

export const leg=(l,s,C,S,u0,v0)=>{l.ik=(T,o={})=>{const h=C.hips,iq=h.quaternion.clone().invert(),p=V3(...T).sub(h.position).applyQuaternion(iq);p.x*=s;const q=limb(l.hip,l.knee,S,p,V3(...(o.pole??[.14,0,1])),u0,v0,V3(0,0,-1));const qh=h.quaternion.clone();if(s<0){qh.y*=-1;qh.z*=-1}l.dir=u0.clone().normalize().applyQuaternion(l.hip.quaternion);l.ank.quaternion.copy(qh.multiply(q).invert().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(o.x??0,o.y??.12,o.z??0,"YXZ"))))}};
// ---------- HERO
export function moves(H){
 const tmp=V3(),toSide=(o,p,a)=>{H.root.updateMatrixWorld(true);return a.side.worldToLocal(o.localToWorld(V3(...p)))};
 // hand rests inside the swinging pocket; lift raises the wrist straight up out of it
 H.pocketT=(i,lift=0,z=-.12)=>toSide(H.leg[i].hip,[1.05,.72+lift,z],H.arm[i]);
 H.pocketIK=(i,lift=0,o={})=>{const a=H.arm[i];a.ik(H.pocketT(i,lift,o.z),{pole:[.5,0,-1],f:[-.03,-1,0],p:[-1,0,.12],...o});a.setHand("relax");a.hand.scale.setScalar(o.scale??.8)};
 H.pockets=(t=0,k=0)=>{for(const i of[0,1])H.pocketIK(i,.1+.05*sin(t*1.3+i*2)*k)};
 // standing on both planted feet, weight moves from leg to leg
 H.stand=(t=0,k=0,o={})=>{const n=(f,s)=>k*nz(t*f,s);H.hips.position.set((o.x??0)+.2*n(.5,1),5.45-.05-.06*abs(n(.5,1))-.025*k*sin(t*2)+(o.y??0),(o.z??0)+.05*n(.43,5));H.hips.rotation.set(o.hx??0,(o.yaw??0)+.03*n(.37,2),-.022*n(.5,1)+(o.hz??0));H.torso.rotation.set((o.lean??0)+.018*k*sin(t*2+.6),(o.tw??0)+.05*n(.45,3),(o.tz??0)+.035*n(.5,1));H.neck.rotation.set(0,0,0);H.headPose(0,0,0);H.arm.forEach((a,i)=>a.lift=.05*k*sin(t*2+.3));const F=o.feet??[[-1.03,1.22,0],[1.03,1.22,0]];H.leg.forEach((l,i)=>l.ik(F[i],o.ft?.[i]))};
 H.headPose=(rx,ry,rz)=>{H.head.rotation.set(rx,ry,rz,"YXZ");const b=max(0,rx);H.head.position.set(sin(ry)*b*.95,b*.5+max(0,-rx)*.1,cos(ry)*b*1.15)};
 // walk: planted foot stays on the ground, returns forward distance
 const AMP=.56,hA=a=>-AMP*sin(a)-.03,kA2=a=>.07+1.12*pow(max(0,cos(a+.3)),1.25)+.13*pow(max(0,cos(a-PI*.72)),4),tA=a=>{const x=(((a-PI/2)/(2*PI))%1+1)%1;return key(x,[[0,-.3],[.08,0],[.32,0],[.5,.62],[.62,.55],[.8,.02],[.93,-.3],[1,-.3]])},zr=a=>-(2.4*sin(hA(a))+1.83*sin(hA(a)+kA2(a)));const DS=zr(PI/2)-zr(PI*1.5);H.step=DS;
 H.walkZ=ph=>{const n=Math.floor((ph-PI/2)/PI),a=ph-n*PI;return n*DS+zr(PI/2)-zr(a)};H.plant=n=>[(n%2?1.03:-1.03),n*DS+zr(PI/2)+.5];H.strike=n=>PI/2+n*PI;
 H.walk=(ph,k=1)=>{let lo=9;H.leg.forEach((l,i)=>{const a=ph+(i?PI:0),h=hA(a),q=kA2(a),t=tA(a);l.hip.rotation.set(h,0,.02);l.knee.rotation.set(q,0,-.02);l.ank.rotation.set(t-h-q,.1,0);const y=-2.4*cos(h)-1.83*cos(h+q);lo=min(lo,y+min(-1.22*cos(t)-2.05*sin(t),-1.22*cos(t)+.95*sin(t)))});
  H.hips.position.set(.26*cos(ph)*k,-lo,0);H.hips.rotation.set(.03,.11*sin(ph)*k,.055*cos(ph)*k);H.torso.rotation.set(.035+.03*cos(ph*2+.6),-.27*sin(ph)*k,-.1*cos(ph)*k);H.neck.rotation.set(0,0,0);H.headPose(-.02+.025*cos(ph*2+1.2),.15*sin(ph)*k,.055*cos(ph)*k);H.arm.forEach((a,i)=>{a.lift=.09*cos(ph*2+.5)+(i?-1:1)*.12*cos(ph)});H.root.updateMatrixWorld(true);H.pocketIK(0,.16+.16*sin(ph));H.pocketIK(1,.16-.16*sin(ph))};
 H.expr=(o={})=>{H.face.U.uF.value.set(o.look??0,o.eye??.5,o.brow??0,o.slant??0);H.face.U.uE.value.set(o.mouth??0,o.smile??.6,o.wide??1,o.eyeR??-1)};}

export const merge=L=>{let v=0,t=0;for(const[g]of L){v+=g.attributes.position.count;t+=g.index?g.index.count:g.attributes.position.count}const P=new Float32Array(v*3),N=new Float32Array(v*3),C=new Float32Array(v*4),I=new Uint32Array(t);let o=0,k=0;for(const[g,m,c]of L){const nm=new THREE.Matrix3().getNormalMatrix(m),a=V3(),n=g.attributes.position.count;const flip=m.determinant()<0;for(let i=0;i<n;i++){a.fromBufferAttribute(g.attributes.position,i).applyMatrix4(m).toArray(P,(o+i)*3);a.fromBufferAttribute(g.attributes.normal,i).applyMatrix3(nm).normalize().toArray(N,(o+i)*3);C.set(c??[g.attributes.col.getX(i),g.attributes.col.getY(i),g.attributes.col.getZ(i),g.attributes.col.getW(i)],(o+i)*4)}const ix=g.index?g.index.array:null,cn=ix?ix.length:n;for(let i=0;i<cn;i++)I[k++]=o+(ix?ix[i]:i);o+=n}const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.BufferAttribute(P,3));g.setAttribute("normal",new THREE.BufferAttribute(N,3));g.setAttribute("col",new THREE.BufferAttribute(C,4));g.setIndex(new THREE.BufferAttribute(I,1));return g};
const T=(p,r=[0,0,0],s=[1,1,1])=>new THREE.Matrix4().compose(V3(...p),new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)),V3(...s));
// ---------- generic rig for the big ones: d = joint offsets
export function rig(C,d){C.root=grp();C.hips=grp([0,d.hy,0],C.root);C.torso=grp(null,C.hips);C.neck=grp(d.neck,C.torso);C.head=grp(null,C.neck);C.arm=[];C.leg=[];C.d=d;for(const s of[-1,1]){const a={};a.side=grp(null,C.torso);a.side.scale.x=s;a.sh=grp(d.sh,a.side);a.el=grp(d.el,a.sh);a.wr=grp(d.wr,a.el);a.hg=grp(null,a.wr);a.hg.rotation.y=-PI/2;arm(a,V3(...d.sh),V3(...d.el),V3(...d.wr),a.hg.quaternion);C.arm.push(a);
  const l={};l.side=grp(null,C.hips);l.side.scale.x=s;l.hip=grp(d.lh,l.side);l.knee=grp(d.kn,l.hip);l.ank=grp(d.an,l.knee);leg(l,s,C,V3(...d.lh),V3(...d.kn),V3(...d.an));C.leg.push(l)}
 // o: hp hip position offset, hr hip rot, tr torso rot, h head rot (x,y,z), feet, ft, arms[{T,f,p,pole}]
 C.pose=(o={})=>{const h=o.hp??[0,0,0];C.hips.position.set(h[0],d.hy+h[1],h[2]);C.hips.rotation.set(...(o.hr??[0,0,0]));C.torso.rotation.set(...(o.tr??[0,0,0]));C.head.rotation.set(...(o.h??[0,0,0]),"YXZ");C.leg.forEach((l,i)=>l.ik((o.feet??d.feet)[i],o.ft?.[i]));C.arm.forEach((a,i)=>{const v={...d.arm,...(o.arms?.[i]??{})};a.lift=v.lift??0;a.ik(v.T,v);if(v.h)a.setHand?.(v.h)})};
 // put the palm of hand i on a point given in torso space, wrist follows
 C.hold=(i,g,f,p,o={})=>{const m=i?1:-1,F=V3(f[0]*m,f[1],f[2]),P=V3(p[0]*m,p[1],p[2]),q=handQ(F,P),w=V3(...(o.off??[0,-.98,.62])).applyQuaternion(q);C.arm[i].ik(V3(g[0]*m,g[1],g[2]).sub(w),{pole:[.8,-.4,-.5],f:F,p:P,...o})};
 // grip a rod: g = point on the rod, d = rod direction, P = palm normal (all torso space), s = thumb towards +d or -d
 C.grip=(i,g,d,P,s=1,o={})=>{const m=i?1:-1,D=V3(d[0]*m,d[1],d[2]).normalize(),p=V3(P[0]*m,P[1],P[2]);p.addScaledVector(D,-p.dot(D)).normalize();const f=D.clone().cross(p).multiplyScalar(s),q=handQ(f,p),w=V3(...(o.off??[0,-.98,.62])).applyQuaternion(q);C.arm[i].ik(V3(g[0]*m,g[1],g[2]).sub(w),{pole:o.pole??[.8,-.4,-.5],f,p});C.arm[i].setHand?.("grip")};
 return C}
