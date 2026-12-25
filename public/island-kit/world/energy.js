/* Idea plants. Built like everything else here: a few big cut masses, painted and shadowed by the island's own light.
   Only part of each plant is lit: the inside of a crown, the tips of young leaves, a stretch of trunk.
   Stages follow the project's context.md: seed planted → sprout → young plant → mature plant, and dormant.
   Colour AND silhouette both say which island an idea came from. */
import * as THREE from '../three.module.min.js';
import {V,put,block} from './blocks.js';
const TAU=Math.PI*2,C=h=>new THREE.Color(h),clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),ease=x=>{x=clamp(x);return x*x*(3-2*x)},mix=(a,b,t)=>a.clone().lerp(b,clamp(t)),step=(a,b,x)=>ease((x-a)/(b-a));
// glow: deep → mid → hot. crown: shaded → lit. bark: foot → branch.
export const ORIGIN={
  spiral:{glow:['#ff3b2a','#ff8b45','#fff0b4'],crown:['#c22c66','#f05a80','#ff9aa0'],bark:['#5c2a4a','#a9596e']},
  verdant:{glow:['#19c96a','#8dff7a','#fbffc2'],crown:['#075f5c','#11907a','#4cc48c'],bark:['#3f2b26','#83553a']},
  pinwheel:{glow:['#1d8dff','#3fe0ff','#ecffff'],crown:['#1f3fd0','#3d7dff','#86c4ff'],bark:['#8f86c8','#efe8ff']}};
export const uN={value:0};
export const treeLight=Array.from({length:6},()=>V(0,-99,0)),treeHue=Array.from({length:6},()=>C('#000'));
/* Patches for the island paint: unfolding growth, and the lit layer on top of ordinary light and shadow */
export const IDEA={
  vertHead:'attribute vec3 mid;attribute vec4 part;attribute float lum;uniform float uShow,uSway;varying vec4 vI;',
  vert:`float gI=smoothstep(part.x*.62,part.x*.62+.38,uShow);gI*=1.+.18*sin(gI*3.1416);transformed=mid+(transformed-mid)*gI;
if(part.y>.5&&part.y<1.5)transformed+=vec3(sin(uSway*.7+part.z),sin(uSway*.9+part.z*1.7)*.6,cos(uSway*.6+part.z))*.014;
if(part.y>2.5){float sI=part.w*.10;transformed.x+=sin(uSway*.9+part.z)*sI;transformed.z+=cos(uSway*.75+part.z)*sI;}
vI=vec4(part.y,part.w,part.z,lum);`,
  fragHead:'uniform float uRest,uSway;uniform vec3 uDeepI,uMidI,uHotI;varying vec4 vI;vec3 rampI(float x){return x<.5?mix(uDeepI,uMidI,x*2.):mix(uMidI,uHotI,x*2.-1.);}',
  frag:`{float beat=.5+.5*sin(uSway*1.2-vI.y*4.+vI.z*.2),L=vI.w,wake=1.-uRest;
 if(vI.x>1.5&&vI.x<2.5)L+=.12*sin(vI.w*17.-uSway*1.8);
 if(vI.x>2.5)L*=.75+.45*smoothstep(.75,1.,sin(vI.y*5.+vI.z-uSway*1.4));
 float f=1.-abs(dot(wn,normalize(cameraPosition-vW)));
 if(vI.x>.5&&vI.x<1.5||vI.x>2.5){                                       // leaves: a little fluorescence, and light coming through from behind
  c+=alb*mix(.05,.30,uNight)*wake;c+=mix(alb,uMidI,.55)*pow(f,2.6)*mix(.20,.42,uNight)*wake;}
 float k=smoothstep(.02,.55,L)*mix(wake,1.,step(1.5,vI.x)*step(vI.x,2.5)*.35);
 c=mix(c,rampI(clamp(L,0.,1.))*(1.+.10*beat),k);
 float gy=dot(c,vec3(.3,.55,.15));c=mix(c,mix(vec3(gy)*vec3(.88,.86,.95),c,.28),uRest);}`};

class Body{
  constructor(r,o,origin){this.r=r;this.o=o;this.origin=origin;this.p=[];this.n=[];this.c=[];this.mid=[];this.part=[];this.lum=[];this.lights=[]}
  tris(P,lum,{birth=0,kind=0,h=0,at,col}={}){const c=at??P.reduce((s,p)=>s.add(p),V(0,0,0)).multiplyScalar(1/P.length),ph=this.r()*TAU,N=V(),e=V();
    for(let i=0;i<P.length;i+=3){N.subVectors(P[i+1],P[i]).cross(e.subVectors(P[i+2],P[i])).normalize();for(let j=0;j<3;j++){const p=P[i+j],q=typeof col==='function'?col(p):col??this.o.bark[0];this.p.push(p.x,p.y,p.z);this.n.push(N.x,N.y,N.z);this.c.push(q.r,q.g,q.b);this.mid.push(c.x,c.y,c.z);this.part.push(birth,kind,ph,h);this.lum.push(typeof lum==='function'?lum(p):Array.isArray(lum)?lum[i+j]:lum)}}return this}
  solid(g,m,lum,o){g=g.index?g.toNonIndexed():g;g.applyMatrix4(m);const p=g.attributes.position,P=[];for(let i=0;i<p.count;i++)P.push(V(p.getX(i),p.getY(i),p.getZ(i)));return this.tris(P,lum,o)}
  limb(pts,w0,w1,{twist=.5,birth=0,span=.3,seg=4,sharp=false,flare=0,lit,col}={}){
    const c=sharp?null:new THREE.CatmullRomCurve3(pts,false,'centripetal'),n=sharp?pts.length-1:seg,at=t=>{if(c)return c.getPoint(t);const u=t*(pts.length-1),i=Math.min(pts.length-2,u|0);return pts[i].clone().lerp(pts[i+1],u-i)},rows=[],K=6;
    for(let i=0;i<=n;i++){const t=i/n,p=at(t),T=at(Math.min(1,t+.02)).sub(at(Math.max(0,t-.02))).normalize(),S=V(0,0,1).addScaledVector(T,-T.z);if(S.lengthSq()<.01)S.set(1,0,0);S.normalize();const N=V(0,0,0).crossVectors(T,S),w=(w0+(w1-w0)*t)*(1+flare*Math.exp(-t*8))*(.94+this.r()*.12);
      rows.push(Array.from({length:K},(_,k)=>{const a=k*TAU/K+twist*t;return p.clone().addScaledVector(S,Math.cos(a)*w).addScaledVector(N,Math.sin(a)*w)}))}
    const y0=pts[0].y,dy=Math.max(.3,2);for(let i=0;i<n;i++){const P=[];for(let k=0;k<K;k++){const q=(k+1)%K;P.push(rows[i][k],rows[i][q],rows[i+1][q],rows[i][k],rows[i+1][q],rows[i+1][k])}this.tris(P,lit??0,{birth:birth+span*i/n,h:i/n,col:col??(p=>mix(this.o.bark[0],this.o.bark[1],p.y/1.7))})}
    const m=at(1);this.tris(rows[n].flatMap((p,k)=>[p,rows[n][(k+1)%K],m]),lit??0,{birth:birth+span,col:col??this.o.bark[1]});return at}
  hollow(p,dir,w,h,birth=.3,tilt=0){dir=dir.clone().normalize();const S=V(-dir.z,0,dir.x).normalize(),U=V(0,0,0).crossVectors(dir,S).multiplyScalar(-1);if(U.y<0)U.negate();const n=6,c=Math.cos(tilt),s=Math.sin(tilt),jit=Array.from({length:n},()=>.88+this.r()*.24),
      R=(k,q,o)=>{const a=k/n*TAU,x=Math.cos(a)*w*q*jit[k%n],y=Math.sin(a)*h*q*jit[k%n];return p.clone().addScaledVector(S,x*c-y*s).addScaledVector(U,x*s+y*c).addScaledVector(dir,o)},rim=[],lit=[],L=[];
    for(let k=0;k<n;k++){const q=(k+1)%n;rim.push(R(k,1.36,-.04),R(q,1.36,-.04),R(q,1.14,.035),R(k,1.36,-.04),R(q,1.14,.035),R(k,1.14,.035),R(k,1.14,.035),R(q,1.14,.035),R(q,.94,0),R(k,1.14,.035),R(q,.94,0),R(k,.94,0));for(const [a,b,la,lb] of [[.96,.55,.42,.70],[.55,0,.70,1.05]]){lit.push(R(k,a,.004),R(q,a,.004),R(q,b,.004),R(k,a,.004),R(q,b,.004),R(k,b,.004));L.push(la,la,lb,la,lb,lb)}}
    this.tris(rim,0,{birth,at:p,col:mix(this.o.bark[0],this.o.bark[1],.55)});this.tris(lit,L,{birth:birth+.05,kind:2,at:p});this.lights.push([p.clone().addScaledVector(dir,.10),Math.max(w,h)*3.6,birth]);return this}
  // A leaf is one fold. Only its tip is lit.
  blade(p,dir,size,{w=.34,birth=.6,tip=0,kind=1,h=.8,fold=.12,droop=.18,cols}={}){const T=dir.clone().normalize(),S=V(0,0,0).crossVectors(T,V(0,1,.01)).normalize(),N=V(0,0,0).crossVectors(S,T),q=(u,s)=>{const W=size*w*.5*Math.sin(Math.PI*clamp(.10+u*.90))**.8,d=p.clone().addScaledVector(T,size*u).addScaledVector(N,size*fold*Math.sin(Math.PI*u)-(s?W*.35:0)).addScaledVector(S,W*s);d.y-=size*droop*u*u;return d};
    const L=u=>tip*step(.52,1,u)*1.02,A=cols??this.o.crown,P=[],K=[],n=3;for(let i=0;i<n;i++){const u=i/n,v=(i+1)/n;for(const s of [-1,1]){P.push(q(u,0),q(u,s),q(v,s),q(u,0),q(v,s),q(v,0));K.push(L(u),L(u),L(v),L(u),L(v),L(v))}}
    this.tris(P,K,{birth,kind,h,at:p,col:x=>mix(A[0],A[1],x.distanceTo(p)/size*1.1)});return this}
  /* One mass of a crown. Outside it is plain painted colour; light gathers underneath, towards the trunk. */
  mass(g,c,ry,tone,birth,{reach=1.0,under=1}={}){const A=this.o.crown,x0=0,z0=0;this.solid(g,put(c.x,c.y,c.z,this.r()*6),p=>{const down=step(.05,-.80,(p.y-c.y)/ry),inward=1-step(.18,reach,Math.hypot(p.x-x0,p.z-z0));return under*down*(.10+.98*inward)},{birth,kind:1,h:.8,at:c.clone(),col:p=>mix(mix(A[0],A[1],tone),A[2],step(-.35,1.05,(p.y-c.y)/ry)*.75)});return this}
  glowAt(p,s,birth){this.lights.push([p,s,birth]);return this}
  geometry(){const g=new THREE.BufferGeometry();for(const [k,v,d] of [['position',this.p,3],['normal',this.n,3],['color',this.c,3],['mid',this.mid,3],['part',this.part,4],['lum',this.lum,1]])g.setAttribute(k,new THREE.Float32BufferAttribute(v,d));return g}
}
/* Shapes for crowns, all with few and blunt facets */
const boulder=(r,a,b,c)=>{const g=new THREE.IcosahedronGeometry(1,1),p=g.attributes.position,s=r()*9;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=1+.075*Math.sin(x*3.3+s)+.07*Math.cos(z*3.7+s*2);p.setXYZ(i,x*k*a,Math.max(-.80,y*k)*b,z*k*c)}g.computeVertexNormals();return g};
const drop=(r,w,h)=>{const n=7,rows=[[.0,.0],[.62,.05],[1,.26],[.86,.52],[.45,.80],[0,1]],P=rows.map(([q,y],j)=>Array.from({length:n},(_,k)=>{const a=(k+(j%2?.5:0))/n*TAU,m=.93+r()*.14;return V(Math.cos(a)*w*q*m,h*(y-.40)+(j===5?h*.02:0),Math.sin(a)*w*q*m)})),pos=[];for(let j=0;j<5;j++)for(let k=0;k<n;k++){const q=(k+1)%n,A=P[j],B=P[j+1];for(const t of j%2?[[A[k],B[q],A[q]],[A[k],B[k],B[q]]]:[[A[k],B[k],A[q]],[A[q],B[k],B[q]]])for(const p of t)pos.push(p.x,p.y,p.z)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.computeVertexNormals();return g};

/* Seed planted: a low mound, and a cut seed just parted; only the inside is lit */
function seedForm(b){const r=b.r;for(let i=0;i<7;i++){const a=i*TAU/7+r()*.4;b.solid(block(.24+r()*.08,.13+r()*.05,.17,r,.6),put(Math.cos(a)*.24,-.05,Math.sin(a)*.24,-a+Math.PI/2,.18),0,{birth:0,col:mix(b.o.bark[0],b.o.bark[1],.35*r())})}
  shell(b,.17,.02);b.glowAt(V(0,.27,0),.72,.1)}
/* The seed itself: two cut halves around a lit core. Health is a drop, Sustainability a squat stacked box, Games a cube on its corner. */
const HUSK={spiral:[[0,.50,0],[.13,.33,.10],[.185,.17,.15],[.10,.01,.07]],verdant:[[.10,.40,.07],[.17,.37,.12],[.19,.20,.155],[.15,.03,.12]],pinwheel:[[0,.50,0],[.125,.375,.09],[.25,.25,.16],[.125,.125,.09],[0,0,0]]};
function shell(b,open,lift){const rows=HUSK[b.origin],c=V(0,.22,0);
  for(const s of [-1,1]){const G=new THREE.Matrix4().makeRotationZ(-s*open).setPosition(s*(.010+open*.13),lift,0),at=(x,y,z)=>V(s*x,y,z).applyMatrix4(G);
    // each row: half width across the seam, height, thickness of this half
    const ring=rows.map(([w,y,t])=>[at(0,y,-w),at(t*.92,y,-w*.52),at(t,y,w*.38),at(0,y,w)]),P=[],quad=(a,p,q,d)=>P.push(a,p,q,a,q,d);
    for(let i=0;i<rows.length-1;i++)for(let k=0;k<3;k++)quad(ring[i][k],ring[i][k+1],ring[i+1][k+1],ring[i+1][k]);
    for(const e of [ring[0],ring.at(-1)])quad(e[0],e[1],e[2],e[3]);
    b.tris(P,0,{birth:.08,at:c,col:p=>mix(b.o.crown[0],b.o.crown[2],p.y*2.1)});
    const seam=[...rows.map(([w,y])=>at(.002,y,-w*.93)),...rows.map(([w,y])=>at(.002,y,w*.93)).reverse()],m=at(.002,.24,0),I=[],L=[];for(let k=0;k<seam.length;k++){I.push(seam[k],seam[(k+1)%seam.length],m);L.push(.55,.55,1)}b.tris(I,L,{birth:.1,kind:2,at:c});
    if(b.origin==='verdant'){b.solid(block(.13,.075,.24,b.r,.45),put(0,0,0).premultiply(new THREE.Matrix4().makeTranslation(s*.075,.40,0)).premultiply(G),0,{birth:.08,at:c,col:b.o.crown[2]})}
    if(b.origin==='pinwheel')b.solid(block(.07,.085,.07,b.r,.4),put(0,0,0).premultiply(new THREE.Matrix4().makeTranslation(s*.155,.21,0)).premultiply(G),0,{birth:.08,at:c,col:C('#ffc23d')})}}
function heldForm(b){shell(b,0,0);b.glowAt(V(0,.24,0),.5,.1)}
/* Sprout: a short stem and three leaves; the tips catch light */
function sproutForm(b){const r=b.r;b.limb([V(0,-.03,0),V(.02,.18,.01),V(-.01,.40,0)],.042,.026,{birth:0,span:.2,seg:3});
  b.blade(V(-.01,.38,0),V(.75,.80,.15),.52,{birth:.30,tip:1,droop:.62,w:.36});b.blade(V(0,.26,0),V(-.9,.72,.1),.34,{birth:.36,tip:.9,droop:.45,w:.40});b.blade(V(0,.17,0),V(.25,.7,-.85),.27,{birth:.42,tip:.8,droop:.4,w:.42});
  for(let i=0;i<4;i++){const a=i*TAU/4+.5;b.solid(block(.16,.09,.12,r,.7),put(Math.cos(a)*.13,-.04,Math.sin(a)*.13,-a),0,{col:b.o.bark[0]})}b.glowAt(V(.335,.455,.07),.42,.4)}
/* Young plant: a broad unlit rosette; slim stems that light up only near the top */
function youngForm(b){const r=b.r;for(let i=0;i<10;i++){const a=i*2.4;b.blade(V(Math.cos(a)*.05,.03,Math.sin(a)*.05),V(Math.cos(a),.62+r()*.4,Math.sin(a)),.58+r()*.18,{w:.42,birth:.05+i*.012,droop:.42,fold:.06,h:.1})}
  for(const [i,[x,z,h,k,bud]] of [[.03,.02,1.42,1,1],[.34,.12,1.02,.82,1],[-.34,.14,1.16,.86,0],[.12,-.32,.88,.8,0],[-.16,-.24,.70,.7,1]].entries()){const o=.25+i*.05,p=V(x*1.2,h,z*1.2),m=V(x*.45,h*.5,z*.45),y1=h;b.limb([V(x*.1,.05,z*.1),m,p],.030,.020,{birth:o,span:.15,seg:4,lit:q=>.95*step(y1*.62,y1,q.y),col:b.o.crown[0]});
    if(bud){const s=.15*k;for(let j=0;j<4;j++){const a=j*TAU/4+.4+i,c=Math.cos(a),q=Math.sin(a);b.limb([p.clone(),p.clone().add(V(c*s,s*1.05,q*s)),p.clone().add(V(0,s*2.7,0))],s*.15,s*.09,{birth:o+.18,span:.04,sharp:true,twist:0,lit:.86})}b.solid(block(s*.46,s*.95,s*.46,r,.7),put(p.x,p.y+s*.6,p.z,.4),1,{birth:o+.25,kind:2});b.glowAt(p.clone().add(V(0,s*1.2,0)),s*5.2,o+.25)}
    else{b.blade(p.clone().add(V(0,-.05,0)),V(x*.8,1.2,z*.8),.36*k,{birth:o+.2,tip:1.05,w:.30,droop:.05});b.glowAt(p.clone().add(V(x*.2,.24*k,z*.2)),.42*k,o+.25)}}}
/* Mature: one silhouette per origin island, all about three times a person's height */
const mature={
  // Health: two trunks that stand by leaning on each other, under one soft crown lit from within
  spiral(b){const r=b.r;b.limb([V(-.42,-.06,.03),V(-.24,.45,.07),V(.10,1.0,.06),V(.42,1.45,.02)],.155,.085,{birth:.02,span:.36,seg:4,flare:.6});b.limb([V(.42,-.06,-.05),V(.26,.42,-.06),V(-.06,1.0,-.07),V(-.42,1.42,.03)],.145,.080,{birth:.05,span:.36,seg:4,flare:.6,twist:-.5});
    b.limb([V(.02,.95,0),V(.05,1.35,.18),V(.14,1.60,.40)],.07,.04,{birth:.3,span:.1,seg:2});b.limb([V(.0,.95,0),V(-.04,1.35,-.18),V(-.10,1.62,-.38)],.07,.04,{birth:.3,span:.1,seg:2});
    b.hollow(V(.02,.86,.165),V(0,.05,1),.075,.12,.34,.3);b.hollow(V(.0,.86,-.17),V(0,.05,-1),.075,.12,.34,-.3);
    for(const [i,[x,y,z,a,c,t]] of [[0,2.02,0,.78,.62,.75],[-.66,1.72,.10,.52,.44,.35],[.70,1.76,-.05,.55,.46,.55],[.10,1.70,.58,.48,.40,.95],[-.10,1.74,-.58,.48,.42,.2],[.34,2.46,.10,.42,.36,1]].entries())b.mass(boulder(r,a,c,a*.95),V(x,y,z),c,t,.46+i*.035,{reach:.95});
    b.glowAt(V(0,1.55,.0),2.1,.55).glowAt(V(.05,1.50,.45),1.0,.6)},
  // Sustainability: a broad cube-cut crown on a stout trunk; a glowing ceiling, and a few strands of light under it
  verdant(b){const r=b.r;b.limb([V(0,-.06,0),V(.05,.45,.02),V(-.02,1.0,0),V(.03,1.55,0)],.235,.16,{birth:.02,span:.34,seg:4,flare:.55});for(let i=0;i<5;i++){const a=i*TAU/5+.3;b.limb([V(Math.cos(a)*.12,.18,Math.sin(a)*.12),V(Math.cos(a)*.36,.06,Math.sin(a)*.36),V(Math.cos(a)*.58,-.06,Math.sin(a)*.58)],.10,.035,{birth:.03,span:.08,seg:2})}
    b.hollow(V(.05,.50,.245),V(.05,0,1),.085,.145,.28,.2);b.hollow(V(-.20,.62,-.05),V(-1,0,-.2),.07,.12,.30);b.hollow(V(.12,.60,-.20),V(.5,0,-1),.075,.12,.30);
    const roof=[[0,1.95,0,1.20,.70,1.08,.55],[-.80,1.60,.12,.88,.54,.86,.25],[.84,1.66,-.08,.94,.60,.88,.45],[.20,1.44,.74,.88,.46,.70,.85],[-.18,1.50,-.76,.86,.50,.66,.1],[.18,2.40,-.04,.74,.44,.70,.95],[-.50,2.12,.30,.56,.36,.54,.8]];
    for(const [i,[x,y,z,w,h,d,t]] of roof.entries()){const o=.44+i*.035,A=b.o.crown,g=block(w,h,d,r,.75);b.solid(g,put(x,y-h/2,z,(r()-.5)*.35,(r()-.5)*.06,(r()-.5)*.06),p=>.42*step(.10,-.5,(p.y-y)/h)*(1-step(.2,1.0,Math.hypot(p.x,p.z))),{birth:o,kind:1,h:.8,at:V(x,y,z),col:p=>mix(mix(A[0],A[1],t),A[2],step(-.4,.55,(p.y-y)/h)*.8)});
      if(i<5){const P=[],L=[],m=8,Y=y-h/2-.012,q=(k,s)=>{const a=k/m*TAU,c=Math.cos(a),e=Math.sin(a),f=.46/Math.max(Math.abs(c),Math.abs(e),.76);return V(x+c*w*f*s,Y-(s?0:.02),z+e*d*f*s)},l=p=>.12+.92*(1-step(.10,1.05,Math.hypot(p.x,p.z)));for(let k=0;k<m;k++)for(const T of [[q(k,.5),V(x,Y-.02,z),q(k+1,.5)],[q(k,1),q(k,.5),q(k+1,.5)],[q(k,1),q(k+1,.5),q(k+1,1)]])for(const p of T){P.push(p);L.push(l(p))}b.tris(P,L,{birth:o,kind:2,h:.7,at:V(x,y,z),col:A[0]})}
      if(i&&i<5)b.limb([V(.02,1.05+.06*i,0),V(x*.55,1.12+.05*i,z*.55),V(x*.72,y-h*.4,z*.72)],.085,.055,{birth:.34,span:.1,sharp:true,twist:0})}
    for(let k=0;k<22;k++){const a=k*2.4,R=.30+.85*Math.sqrt(k/22),x=Math.cos(a)*R,z=Math.sin(a)*R,y=1.36+.10*r(),inner=1-step(.45,1.05,R),n=3+(r()*4|0);for(let c=0;c<n;c++){const s=.075*(1-.08*c);b.solid(block(s,.10,s*.6,r,.6),put(x,y-.12*(c+1),z,a+c*.5),inner*(.55+.12*c),{birth:.62+c*.02,kind:3,h:c/n,col:p=>mix(b.o.crown[0],b.o.crown[1],c/n)})}}
    b.glowAt(V(0,1.38,0),2.4,.55).glowAt(V(.1,1.2,.5),1.1,.6)},
  // Games: a pale banded trunk with one lit stretch, and tall cut drops at four different levels
  pinwheel(b){const r=b.r,P=[V(-.04,-.06,0),V(.08,.55,.03),V(-.05,1.10,-.02),V(.06,1.72,0)];b.limb(P,.150,.075,{birth:.02,span:.36,sharp:true,flare:0,twist:.3});for(let i=0;i<4;i++){const a=i*TAU/4+.5;b.limb([V(Math.cos(a)*.06,.14,Math.sin(a)*.06),V(Math.cos(a)*.36,-.05,Math.sin(a)*.36)],.075,.03,{birth:.03,span:.08,sharp:true,twist:0})}
    const on=y=>{const u=clamp((y+.06)/1.78)*3,i=Math.min(2,u|0);return P[i].clone().lerp(P[i+1],u-i)};for(let i=0;i<7;i++){const y=.98+i*.11+r()*.04,p=on(y),a=r()*6;b.solid(block(.17,.030,.05,r,.3),put(p.x+Math.cos(a)*.085,p.y,p.z+Math.sin(a)*.085,-a+Math.PI/2),0,{birth:.3,col:C('#2b2470')})}
    for(let i=0;i<7;i++){const y=.22+i*.115,p=on(y),a=i*1.35+.9,w=.150-.075*y/1.78;b.hollow(p.addScaledVector(V(Math.cos(a),0,Math.sin(a)),w*.97),V(Math.cos(a),0,Math.sin(a)),.050,.085,.14+i*.02,.45)}b.lights.length=0;b.glowAt(V(.05,.50,0),1.25,.2);
    for(const [i,[x,y,z,w,h,t]] of [[.04,2.34,0,.47,1.22,.8],[-.56,1.74,.10,.36,.94,.3],[.58,1.94,-.06,.39,1.02,.55],[.18,1.56,.52,.31,.80,1],[-.14,1.66,-.52,.32,.84,.15]].entries()){const c=V(x,y,z),o=.46+i*.04;if(i)b.limb([on(.92+.12*i),V(x*.72,y-h*.55,z*.72),V(x,y-h*.36,z)],.055,.034,{birth:.32+i*.02,span:.1,sharp:true,twist:0});b.mass(drop(r,w,h),c,h*.40,t,o,{reach:1.35,under:.92});b.glowAt(V(x*.9,y-h*.32,z*.9),w*2.0,o)}},
};
export const CROWN={held:[.2,.5,0],seed:[.30,.5,0],sprout:[.40,.6,.05],young:[.95,1.75,.07],mature:[1.45,3.0,.26]}; // half width, height, trunk radius
/* One geometry per origin and stage, a few variants each, shared by every plant that uses it */
const cache=new Map();
export function form(origin,stage,variant=0){
  const key=origin+stage+variant;if(cache.has(key))return cache.get(key);
  let q=((variant*977+7)*7919+origin.length*131)>>>0;const r=()=>{q=(1664525*q+1013904223)>>>0;return q/4294967296},src=ORIGIN[origin],b=new Body(r,{crown:src.crown.map(C),bark:src.bark.map(C)},origin);
  ({held:heldForm,seed:seedForm,sprout:sproutForm,young:youngForm,mature:mature[origin]})[stage](b);
  const air=new THREE.BufferGeometry();air.setAttribute('position',new THREE.Float32BufferAttribute(b.lights.flatMap(([p])=>[p.x,p.y,p.z]),3));air.setAttribute('sz',new THREE.Float32BufferAttribute(b.lights.map(a=>a[1]),1));air.setAttribute('birth',new THREE.Float32BufferAttribute(b.lights.map(a=>a[2]),1));
  const body=b.geometry();body.computeBoundingSphere();const made={body,air};cache.set(key,made);return made}
const AIR={vertexShader:'attribute float sz,birth;uniform float uShow,uScale;varying float a;void main(){a=smoothstep(birth*.62+.2,birth*.62+.38,uShow);vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(400.,sz*a*uScale*projectionMatrix[1][1]/gl_Position.w*.5);}',
  fragmentShader:`uniform sampler2D uMap;uniform vec3 uMid;uniform float uNight,uRest,uTime;varying float a;void main(){float k=texture2D(uMap,gl_PointCoord).a;k*=k*(.9+.1*sin(uTime*1.2));float s=k*mix(.13,.34,uNight)*(1.-uRest)*a;gl_FragColor=vec4(uMid*s,s*mix(.7,.2,uNight));
  #include <colorspace_fragment>
  }`};
/* One idea plant. `skin(uniforms)` returns the paint of the island it stands on.
   A new stage rises as the old one folds away, from the same point on the ground. */
export function ideaPlant({origin,skin,glow,variant=0}){
  const root=new THREE.Group(),glowHex=ORIGIN[origin].glow,forms=new Map();let stage=null,since=0,first=true;
  const make=name=>{const f=form(origin,name,variant),U={uShow:{value:0},uSway:{value:0},uRest:{value:0},uDeepI:{value:C(glowHex[0])},uMidI:{value:C(glowHex[1])},uHotI:{value:C(glowHex[2])}},mesh=new THREE.Mesh(f.body,skin(U));mesh.receiveShadow=mesh.castShadow=true;
    const G={uShow:U.uShow,uTime:U.uSway,uNight:uN,uRest:U.uRest,uMid:U.uMidI,uScale:{value:1},uMap:{value:glow}},air=new THREE.Points(f.air,new THREE.ShaderMaterial({uniforms:G,...AIR,transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor}));air.frustumCulled=false;air.renderOrder=5;root.add(mesh,air);
    const made={U,G,mesh,air,from:0};forms.set(name,made);return made};
  return {root,origin,hue:C(glowHex[1]),get stage(){return stage},light:0,
    set(next,now,instant){if(next===stage)return false;for(const f of forms.values())f.from=f.U.uShow.value;if(!forms.has(next))make(next);stage=next;since=now;first=instant||first;return true},
    // rest: 0 awake … 1 fully dormant. Returns true while it is still changing.
    update(t,now,rest,px){const k=first?1:clamp((now-since)/1600),busy=k<1;if(!busy)first=false;const size=1-.58*rest;root.scale.setScalar(size);
      for(const [name,f] of forms){const s=name===stage?ease(k)*(1-f.from)+f.from:f.from*(1-ease(k/.45));f.U.uShow.value=s;f.U.uSway.value=t;f.U.uRest.value=rest;f.G.uScale.value=px*size;f.mesh.visible=f.air.visible=s>.002;
        if(name!==stage&&s<=.002){f.mesh.material.dispose();f.air.material.dispose();root.remove(f.mesh,f.air);forms.delete(name)}}
      this.light=(1-rest)*({seed:.10,sprout:.22,young:.5,mature:1}[stage]??0)*ease(k);return busy},
    dispose(){for(const f of forms.values()){f.mesh.material.dispose();f.air.material.dispose()}root.removeFromParent()}};
}
