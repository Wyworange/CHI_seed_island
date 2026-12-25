/* Three worlds from one box. y = 0 is each island's main ground; the sea lies at `sea`. */
import * as THREE from '../three.module.min.js';
import {V,put,block,turf} from './blocks.js';
const TAU=Math.PI*2;
const sheet=(world,pts,mat)=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pts.flat(),3));g.computeVertexNormals();const m=new THREE.Mesh(g,mat);m.renderOrder=2;world.add(m);return m};
const pool=(world,[x0,z0,x1,z1],y,mat)=>sheet(world,[[x0,y,z0],[x0,y,z1],[x1,y,z1],[x0,y,z0],[x1,y,z1],[x1,y,z0]],mat);

/* Decoration without trees: stones that have let go of the ground. They never glow, so planted ideas stay the brightest thing. */
// Health: a cairn whose stones part and settle with the same nine-second breath
function cairn({make,r,P,m,ups},x,y,z,s=1){const w=[.95,.78,.60,.44,.28],h=[.30,.27,.25,.22,.24];let at=y;w.forEach((k,i)=>{const o=make(b=>b.rock.add(block(k*s,h[i]*s,k*s*.92,r,.45),put(0,0,0,r()*.8),i===3?P.accent:m.tone())),base=at;at+=h[i]*s+.02;o.position.set(x,base,z);if(i===0)m.solid(x,y,z,.8*s,1.35*s,.8*s);
  ups.push(t=>{const b=.5-.5*Math.cos(t*TAU/9-.12*i);o.position.y=base+i*(.05+.17*b)*s;o.rotation.y=i*.3+.10*b*i})})}
// Sustainability: pieces of terrace drifting beside the island, still carrying their moss
function drifter({make,r,P,m,ups,lump},x,y,z,s=1){const o=make(b=>{b.rock.add(block(1.25*s,.42*s,1.0*s,r,.5),put(0,0,0),m.tone());b.rock.add(turf(1.25*s,1.0*s,r,{over:.05,bite:.2}),put(0,.42*s,0),P.ground[1]);
    for(const [a,c,d,k] of [[-.2,-.42,.05,.62],[.25,-.36,-.1,.46],[-.05,-.80,0,.34],[.1,-1.08,.05,.18]])b.rock.add(block(k*s,.40*s,k*s,r,.7),put(a*s,c*s,d*s,r()),m.tone(-.03));
    b.rock.add(block(.24*s,.55*s,.24*s,r,.6),put(.32*s,.42*s,-.18*s,.3),m.tone())}),q=r()*6;o.position.set(x,y,z);ups.push(t=>{o.position.y=y+.16*Math.sin(t*.35+q);o.rotation.y=q+.12*Math.sin(t*.2+q)})}
// Games: eight cubes that come apart and lock together again
function puzzle({make,r,P,m,ups},x,y,z,s=.42){const cols=[P.bloom[0],P.leaf[1],P.water,P.cream],set=[];for(let i=0;i<8;i++){const d=[i&1?1:-1,i&2?1:-1,i&4?1:-1],o=make(b=>b.rock.add(block(s*.97,s*.97,s*.97,r,.28),put(0,-s*.485,0),i%2?cols[(i>>1)%4]:m.tone()));set.push([o,d])}
  const q=r()*6;ups.push(t=>{const u=Math.sin(t*.45+q),e=.5+.27*Math.max(0,u)**2*3.2,a=t*.16+q,c=Math.cos(a),v=Math.sin(a);for(const [o,[i,j,k]] of set){const X=i*s*e,Z=k*s*e;o.position.set(x+X*c+Z*v,y+j*s*e+.08*Math.sin(t*.6+q),z-X*v+Z*c);o.rotation.y=a}})}

/* Health & Wellbeing — stress, breath, leaning on each other.
   A stepped pool you walk down into slowly; standing stones that wind up around a light; slabs that hold each other. */
export function health(k){
  const {world,m,B,P,r,make,glow,water,ups,sea}=k,g=k.tufts(.12);
  const well=[1.0,-2.5,4.4,.9],inWell=(x,z)=>x>well[0]&&x<well[2]&&z>well[1]&&z<well[3];
  // Shore: platforms sink into the sea one after another.
  m.deck([-6.6,-4.6,6.2,4.6],0,{solid:true,base:sea-2.2,green:.5,torn:.36,unit:1.12,wear:.16,step:.03,hole:(x,z)=>inWell(x,z)||Math.hypot(x/6.7,z/4.9)>1.04});
  m.deck([-8.0,-3.0,-5.9,2.6],-.30,{solid:true,base:sea-2,green:.4,torn:.45,unit:1.15,wear:.2,step:.04});m.deck([5.7,-2.6,7.7,3.6],-.28,{solid:true,base:sea-2,green:.4,torn:.45,unit:1.15,wear:.2,step:.04});
  m.deck([-4.8,4.3,3.6,6.0],-.28,{solid:true,base:sea-2,green:.5,torn:.4,unit:1.2,wear:.2,step:.04});m.deck([-3.2,-6.0,4.0,-4.3],-.26,{solid:true,base:sea-2,green:.5,torn:.5});
  m.deck([-6.3,3.0,-3.9,5.4],-.48,{solid:true,base:sea-2,green:.12,torn:.45,unit:1.2,wear:.2,step:.04});m.deck([1.4,5.6,5.6,7.1],-.48,{solid:true,base:sea-2,green:.1,torn:.45,unit:1.2,wear:.2,step:.04});
  // Stepping slabs curl away from the shore, wider and wider apart: a long breath out.
  for(let i=0;i<17;i++){const t=i/16,a=2.55-t*2.35,R=7.4+t*2.4,s=1.0-.5*t,x=Math.cos(a)*R,z=Math.sin(a)*R*.86;m.one(x,sea-1.1,z,s*1.1,1.1+.26-.16*t,s*.9,{ry:-a+(r()-.5)*.2,wear:.5});if(r()<.35)m.moss(x,sea+.26-.16*t,z,s*.8,s*.6,{ry:-a});m.rects.push([x,z,s*.8,s*.7,sea-1.1,sea+.2])}
  // The stepped pool
  const [x0,z0,x1,z1]=well;for(let i=0;i<4;i++){const d=.36*i,y=-.10-.17*i,h=.55,L=x1-x0-2*d,W=z1-z0-2*d,n=Math.max(2,Math.round(L/.8)),q=Math.max(1,Math.round((W-.72)/.8));
    for(const zz of [z0+d+.18,z1-d-.18])for(let j=0;j<n;j++)m.one(x0+d+(j+.5)*L/n,y-h+(r()-.5)*.02,zz,L/n*.985,h,.36,{wear:.22});
    for(const xx of [x0+d+.18,x1-d-.18])for(let j=0;j<q;j++)m.one(xx,y-h+(r()-.5)*.02,z0+d+.36+(j+.5)*(W-.72)/q,.36,h,(W-.72)/q*.985,{wear:.22})}
  m.one((x0+x1)/2,-1.25,(z0+z1)/2,x1-x0-2.4,.3,z1-z0-2.4,{wear:.1,col:P.water});pool(world,[x0+.75,z0+.75,x1-.75,z1-.75],-.47,water);
  m.one(2.7,-1.0,-.8,.62,.72,.62,{ry:.4,wear:.4,col:P.accent});m.moss(3.9,.02,1.1,.8,.4);
  // Standing stones wind upwards around the breathing light.
  const cx=-2.6,cz=-.7;m.deck([cx-1.9,cz-1.8,cx+1.9,cz+1.8],.30,{thick:.42,green:.14,torn:.18,unit:.72,step:.02});
  m.stair([cx+.2,.30,cz+1.7],[cx+.5,.0,cz+2.35],1.3);
  const N=15;for(let i=0;i<N;i++){const t=i/(N-1),a=1.05-t*TAU*.98,R=1.55-.12*t,h=.42+2.75*t**1.35;if(i>=N)break;const x=cx+Math.cos(a)*R,z=cz+Math.sin(a)*R;m.pillar(x,z,.28,.30+h,.40+.05*t,{cap:false,wear:.38,col:i>N-5?P.bloom[Math.max(0,N-1-i)%3]:undefined});if(r()<.35)m.moss(x,.32+h,z,.42,.42,{thick:.07})}
  for(const a of [.2,1.9,3.0,4.3])m.one(cx+Math.cos(a)*.86,.28,cz+Math.sin(a)*.86,.62,.30,.34,{ry:-a+Math.PI/2,wear:.3});
  const orb=make(b=>{b.rock.add(block(.52,.52,.52,r,.5),put(0,-.26,0),P.cream)}),halo=glow('#ffb08c',.6);orb.position.set(cx,1.5,cz);halo.position.copy(orb.position);world.add(halo);orb.children.forEach(c=>c.material=new THREE.MeshBasicMaterial({color:'#ffe9d2'}));
  // Two slabs that stand only because the other one is there.
  for(const [x,z,ry,s] of [[-.4,3.0,.35,1],[-4.6,2.9,1.2,.72]]){const c=Math.cos(ry),q=Math.sin(ry);for(const k of [-1,1])m.one(x+c*k*.62*s,-.02,z-q*k*.62*s,.26*s,2.05*s,.95*s,{ry,rz:k*.36,wear:.42,col:k>0?P.accent:P.cream});m.one(x,-.05,z,1.5*s,.12,1.3*s,{ry,wear:.3})}
  // Broad shelves climb once around the light, open underneath: a slow walk up, the same turn as a breath.
  const rise=[[1.2,-4.7,.85,1.5],[-1.5,-5.5,1.75,1.45],[-4.3,-5.0,2.75,1.45],[-6.5,-3.2,3.85,1.4],[-7.0,-.6,5.0,1.5]];
  rise.forEach(([x,z,h,q],i)=>{if(i%2===0&&i<4)m.deck([x-q,z-q*.9,x+q,z+q*.9],h,{solid:true,base:sea-2.4,green:.5,torn:.2,unit:1.2,wear:.18,step:.03});else{m.deck([x-q,z-q*.9,x+q,z+q*.9],h,{thick:.75,green:.5,torn:.16,unit:1.2,wear:.18,step:.03});for(const a of [-1,1])for(const c of [-1,1])m.pillar(x+a*(q-.42),z+c*(q*.9-.42),sea-2,h-.7,.66,{cap:false,wear:.35})}
    if(i){const [X,Z,H]=rise[i-1],dx=x-X,dz=z-Z,L=Math.hypot(dx,dz);for(let s=1;s<4;s++){const t=.5+(s-2.6)*.62/L;m.one(X+dx*t,H-.1,Z+dz*t,1.25,.1+(h-H)*s/4,.62,{ry:-Math.atan2(dz,dx)+Math.PI/2,wear:.22})}}});
  m.one(1.0,-.02,-3.02,1.5,.44,.72,{wear:.25});m.one(-.9,-.02,-3.75,.72,.62,1.2,{wear:.3}); // the first two steps up
  m.frame(-6.4,-3.4,3.85,{w:1.5,h:1.7,ry:.9});m.pillar(-7.9,.3,5.0,6.1,.5,{wear:.5});m.pillar(-1.9,-6.1,1.75,2.9,.5,{wear:.6});m.one(-1.0,1.73,-4.9,.7,.34,.45,{wear:.3});
  // Seats that face each other
  for(const [x,z] of [[2.7,2.75]])for(let i=0;i<5;i++){const a=i*TAU/5+.3;m.one(x+Math.cos(a)*.85,-.02,z+Math.sin(a)*.85,.44,.34+(i%2)*.06,.44,{ry:-a,wear:.4,col:i===1?P.bloom[1]:undefined})}
  m.frame(3.0,-3.35,-.02,{w:1.7,h:1.9,ry:.05});m.pillar(-6.7,1.6,-.35,1.05,.4,{wear:.7});m.pillar(6.6,2.4,-.35,.75,.42,{wear:.8});
  cairn(k,-3.9,2.75,-5.3,1);cairn(k,5.2,-.02,-3.6,.8);cairn(k,-4.3,-.45,4.6,.62);
  k.dress({bush:7,fern:12,rubble:4,cols:P.leaf});
  ups.push(t=>{const b=.5-.5*Math.cos(t*TAU/9);orb.position.y=1.35+.55*b;orb.rotation.y=t*.12;halo.position.copy(orb.position);halo.scale.setScalar(1.2+1.7*b);halo.material.opacity=.3+.35*b});
}

/* Sustainability — cycles, shared shelter, small acts adding up.
   Terraces stand on columns, open underneath. Water is lifted by a wheel and comes down level by level. */
export function sustain(k){
  const {world,m,B,P,r,make,water,ups,sea,falls}=k;
  const S=(rect,y,o)=>m.deck(rect,y,{solid:true,base:sea-3,torn:.4,...o});
  // Solid rock behind and two broken towers; everything else is slabs on legs.
  S([-5.0,-7.4,-1.2,-4.0],1.35,{green:.7});S([-1.9,-8.4,2.6,-4.9],2.75,{green:.6});S([-.6,-9.2,1.7,-7.2],3.3,{green:.5});S([2.2,-7.0,6.2,-3.9],.65,{green:.7});S([5.4,-5.8,8.2,-2.4],-1.6,{green:.7});S([-7.6,-6.0,-4.6,-2.6],-.9,{green:.7});
  S([-7.0,-2.8,-4.9,-.2],-.02,{green:.7,torn:.2});S([4.9,-3.2,7.0,-.4],-.02,{green:.7,torn:.2});
  const legs=(xs,zs,y1,y0,s=.52)=>{for(const x of xs)for(const z of zs)m.pillar(x+(r()-.5)*.2,z+(r()-.5)*.2,y0,y1,s*(.85+r()*.35),{wear:.45})};
  const L0=[-5.4,-4.4,5.4,2.7];m.deck(L0,0,{thick:.85,green:.62,torn:.22,unit:.84,hole:(x,z)=>x>.55&&x<1.45&&z>-3.4});
  m.deck([-7.2,-.4,-4.8,2.2],0,{thick:.8,green:.6});m.deck([4.8,-.6,7.0,2.0],0,{thick:.8,green:.6});
  const T1=[-6.6,2.3,-1.7,5.1],T2=[-2.3,4.3,4.0,7.4],T3=[3.2,2.2,7.4,5.2],T4=[-7.6,5.2,-2.6,8.4],T5=[3.4,6.4,7.0,9.0];
  m.deck(T1,-1.35,{thick:.75,green:.62,torn:.3});m.deck(T2,-2.75,{thick:.75,green:.5,torn:.3});m.deck(T3,-1.75,{thick:.75,green:.62,torn:.3});m.deck(T4,-4.15,{thick:.7,green:.55,torn:.35});m.deck(T5,-4.25,{thick:.7,green:.5,torn:.4});
  legs([-4.7,-2.6,2.6,4.6],[-2.6,-.2],-.7,sea-1.5,.62);legs([-4.4,-2.4],[1.9],-.7,-1.4);legs([2.4,4.5],[2.0],-.7,sea-1.5);
  legs([-6.0,-4.0,-2.2],[2.8,4.7],-2.0,sea-1.5);legs([-1.6,.6,3.2],[4.9,6.9],-3.4,sea-1.5);legs([4.0,6.6],[2.8,4.7],-2.4,sea-1.5);legs([-6.8,-4.8,-3.2],[5.9,7.8],-4.7,sea-1.5,.45);legs([4.1,6.2],[7.0,8.4],-4.8,sea-1.5,.45);
  // Stairs tie the levels together, back and forth.
  m.stair([-3.2,0,2.55],[-5.3,-1.35,3.6],1.15,{rail:1});m.stair([-2.0,-1.35,4.3],[.1,-2.75,5.2],1.1,{rail:1});m.stair([-1.7,-2.75,6.6],[-4.0,-4.15,7.0],1.15,{rail:1});m.stair([3.9,-2.75,5.9],[4.7,-1.75,4.6],1.0,{rail:1});m.stair([2.6,0,2.5],[4.1,-1.75,3.4],1.05,{rail:1});m.stair([3.2,-2.75,7.0],[4.6,-4.25,7.9],1.0,{rail:1});m.stair([-6.2,-4.15,8.0],[-7.0,sea-.2,9.4],1.1);
  m.stair([-2.8,0,-3.6],[-3.2,1.35,-5.0],1.1);m.stair([-1.6,1.35,-5.4],[-.2,2.75,-6.2],1.0);
  // The shared hall: every frame rests on its neighbour.
  for(const z of [-2.9,-1.6,-.3])m.frame(-2.3,z,-.02,{w:2.5,h:1.95-.0*z,s:.34});for(const x of [-3.55,-2.3,-1.05])m.one(x,2.24,-1.6,.26,.22,3.5,{wear:.5});m.moss(-2.3,2.48,-2.0,2.2,1.4,{over:.1,bite:.4});
  for(const x of [-3.7,-2.9,-1.5,-.95])m.vine(x,2.3,-.15,.5+r()*.8);
  m.frame(3.4,-1.9,-.02,{w:1.6,h:1.6,ry:.2,broken:1});m.frame(-5.6,3.4,-1.38,{w:1.3,h:1.25,ry:1.4});m.frame(5.6,4.1,-1.78,{w:1.5,h:1.4,ry:-.2});m.frame(-5.6,6.6,-4.2,{w:1.4,h:1.3,ry:.25,broken:1});m.pillar(6.2,-1.4,-.05,1.9,.46,{wear:.7});m.pillar(1.9,-6.3,2.7,3.9,.5,{wear:.7});m.pillar(-1.3,-6.6,2.7,3.5,.46,{wear:.8});
  // Water: a channel on the top level, a fall, a basin, a fall, the sea.
  for(let i=0;i<7;i++){const z=-3.0+i*.86;for(const x of [.40,1.60])m.one(x,-.35,z,.26,.62+(r()-.5)*.1,.84,{wear:.45})}m.one(1,-.55,-.2,1.1,.4,6.0,{wear:.05,col:P.water});pool(world,[.52,-3.3,1.48,2.9],.03,water);
  falls([1,.03,2.9],[1,-2.62,3.6],.92);for(const [x,z,w,d] of [[-.35,4.6,.3,2],[2.35,4.6,.3,2],[1,3.6,2.7,.3],[.1,5.65,1.1,.3],[1.95,5.65,.9,.3]])m.one(x,-2.85,z+0,w,.5,d,{wear:.45});pool(world,[-.2,3.75,2.2,5.6],-2.52,water);falls([1.2,-2.52,5.55],[1.2,-2.70,7.35],.6,.05);falls([1.2,-2.70,7.35],[1.2,sea,7.9],.6);
  m.one(1.2,-3.0,6.5,.75,.31,1.9,{wear:.1,col:P.water});
  const wheel=make(b=>{const R=1.42;for(let i=0;i<8;i++){const a=i*TAU/8;for(const z of [-.27,.27])b.rock.add(block(.13,R*1.0,.10,r,.3),put(0,0,z).multiply(new THREE.Matrix4().makeRotationZ(a)),P.wood[0]);const q=put(0,0,0).multiply(new THREE.Matrix4().makeRotationZ(a)).multiply(put(0,R-.12,0));b.rock.add(block(.58,.34,.72,r,.35),q,i%2?P.wood[1]:P.accent);b.rock.add(block(R*.80,.10,.10,r,.2),q.clone().multiply(put(.52,.02,-.30,0,0,-.39)),P.wood[0]);b.rock.add(block(R*.80,.10,.10,r,.2),q.clone().multiply(put(.52,.02,.30,0,0,-.39)),P.wood[0])}b.rock.add(block(.42,.42,.95,r,.4),put(0,-.21,0),P.cream)});
  m.solid(2.95,-2.5,3.35,2.5,2.5,.75);wheel.position.set(2.75,-1.25,4.2-.75);wheel.position.z=3.35;wheel.position.x=2.0+.95;wheel.scale.setScalar(.92);
  for(const z of [2.8,3.95])m.pillar(2.95,z,-2.8,-1.25,.24,{cap:false,wear:.3});
  ups.push(t=>{wheel.rotation.z=t*.3});
  // Strands hang from the open edges.
  for(const t of m.tops)if(t.rim&&t.y>sea+1.2&&r()<.34){const a=r()<.7?1:-1;m.vine(t.x+(r()-.5)*t.w*.7,t.y-.02,t.z+a*(t.d/2+.03),.35+r()*1.15,0,a)}
  for(const [x,y,z,s] of [[-8.6,1.6,-1.4,1.45],[8.9,2.4,-3.2,1.6],[-4.6,3.4,-7.6,1.0],[5.4,3.0,-6.8,.9],[9.6,-1.6,5.0,1.05]])drifter(k,x,y,z,s);
  k.dress({bush:26,fern:52,rubble:26,cols:P.leaf});
}

/* Games & Play — cause and effect, levels, balance.
   The coast comes apart into cubes that still move; every piece looks like it could be pushed. */
export function games(k){
  const {world,m,B,P,r,make,lamp,ups,sea,noise}=k;
  const bright=[P.bloom[0],P.leaf[1],P.water,P.cream,P.bloom[2],P.leaf[2]];
  m.deck([-6.0,-4.4,6.0,4.2],0,{solid:true,base:sea-2.4,green:.46,torn:.30,unit:1.0,wear:.2,step:.05,hole:(x,z)=>Math.hypot(x/6.4,z/4.7)>1.05});
  m.deck([-4.6,-6.0,1.0,-4.1],.35,{solid:true,base:sea-2,green:.5,torn:.45});m.deck([-7.8,-2.4,-5.7,1.8],-.18,{solid:true,base:sea-2,green:.35,torn:.5});m.deck([5.6,-3.0,7.6,2.2],-.2,{solid:true,base:sea-2,green:.35,torn:.5});m.deck([-3.0,3.9,4.6,5.7],-.24,{solid:true,base:sea-2,green:.35,torn:.5});
  // Loose cubes along the coast rise and sink out of step.
  const loose=[];for(let i=-9;i<=9;i++)for(let j=-7;j<=7;j++){const x=i*1.02,z=j*1.02,d=Math.hypot(x/7.5,z/5.9);if(d<1.06||d>1.62||noise(i*.45+3,j*.45+8)<.47+(d-1)*.35)continue;const s=.90,h=.25+r()*.8,c=r();
    const o=make(b=>{b.rock.add(block(s,2.2,s,r,.3),put(0,-2.2,0),m.tone());if(c<.42)b.rock.add(block(s*.74,.07,s*.74,r,.15),put(0,-.02,0),bright[r()*6|0])});o.position.set(x,sea+h,z);loose.push([o,sea+h,r()*6,.05+r()*.13]);m.rects.push([x,z,s,s,sea-2,sea+.2])}
  // Floor pieces that lock into each other
  const cells=[[0,0],[1,0],[1,1],[2,1],[-1,0],[-1,-1],[0,-1],[-2,-1],[0,1],[-1,1],[1,-1],[2,0],[-2,0],[-2,1],[2,-1],[0,2],[1,2],[-1,2],[0,-2],[1,-2],[-1,-2]],own=[0,0,0,0,1,1,1,1,2,2,3,3,4,4,3,2,2,4,5,5,5];cells.forEach(([a,b],i)=>m.one(a*.56,.0,b*.56,.53,.12+(own[i]%3)*.02,.53,{wear:.18,col:bright[own[i]]}));
  // Pinwheel: four plain slabs around one cube
  m.pillar(0,-.02,.08,3.5,.42,{wear:.3,col:P.accent});const mill=make(b=>{for(let i=0;i<4;i++){const q=new THREE.Matrix4().makeRotationZ(i*TAU/4);b.rock.add(block(.84,1.72,.16,r,.35),q.clone().multiply(put(.30,.18,0)),bright[[0,2,1,4][i]]);b.rock.add(block(.40,.50,.20,r,.3),q.clone().multiply(put(.44,1.25,.04)),P.cream)}b.rock.add(block(.42,.42,.5,r,.3),put(0,-.21,.02),P.leaf[2])});mill.position.set(0,3.75,.34);mill.scale.setScalar(1.3);
  // Levels: each cube turned a little, each one higher
  const tx=-3.0,tz=-1.7;let y=-.02;for(const [s,h,a] of [[2.7,.95,.05],[2.3,.92,.32],[1.95,.90,-.12],[1.6,.86,.42],[1.28,.82,.1],[.98,.76,-.3],[.70,.66,.25]]){m.one(tx,y,tz,s,h,s,{ry:a,wear:.32,col:y<.5?undefined:bright[(y*3|0)%6]});y+=h}
  for(let i=0;i<9;i++){const t=i/8,a=1.9-t*3.6,R=1.86-.62*t;m.one(tx+Math.cos(a)*R,-.02,tz+Math.sin(a)*R,.52,.3+t*2.9,.52,{ry:-a,wear:.3,col:i%3===2?P.leaf[2]:undefined})}
  m.pillar(tx,tz,y-.02,y+.9,.09,{cap:false,wear:.1,col:P.cream});m.one(tx+.30,y+.50,tz,.56,.36,.05,{wear:.3,col:P.bloom[0]});
  // The next level is a scaffold: a platform on frames, and a smaller one on top of that
  m.deck([1.6,-6.8,5.8,-4.2],.12,{solid:true,base:sea-2.2,green:.4,torn:.35,unit:1.0});m.deck([1.9,-6.6,5.4,-4.0],2.15,{thick:.5,green:.45,torn:.12,unit:.9});m.deck([2.5,-6.3,4.8,-4.3],4.1,{thick:.5,green:.6,torn:.1,unit:.9});
  [[2.3,-6.2],[5.0,-6.2],[2.3,-4.4],[5.0,-4.4]].forEach(([x,z],i)=>m.pillar(x,z,.1,1.7,.46,{wear:.25,col:bright[[0,3,1,5][i]]}));[[2.9,-5.9],[4.4,-5.9],[2.9,-4.7],[4.4,-4.7]].forEach(([x,z],i)=>m.pillar(x,z,2.1,3.65,.40,{wear:.25,col:i%2?undefined:bright[i+2]}));
  for(let i=0;i<5;i++)m.one(1.62-.04*i,.0,-3.75-.50*i,.8,.42+.42*i,.5,{wear:.25,col:i%2?bright[4]:undefined});for(let i=0;i<4;i++)m.one(5.02,2.1,-4.5-.42*i,.46,.4+.44*i,.42,{wear:.25,col:i%2?undefined:bright[1]});
  // Falling slabs: push one and the push travels.
  const dom=[];const path=new THREE.CatmullRomCurve3([V(-4.6,0,1.5),V(-2.9,0,2.9),V(-.6,0,2.6),V(1.3,0,3.1),V(3.3,0,2.4),V(4.5,0,.7),V(3.9,0,-1.3)]);const N=24;
  for(let i=0;i<N;i++){const p=path.getPointAt(i/(N-1)),t=path.getTangentAt(i/(N-1)),h=.62+.42*i/N,o=make(b=>b.rock.add(block(.50,h,.13,r,.22),put(0,0,0),i%4===0?bright[(i/4)%6]:m.tone(.03)));o.position.set(p.x,.05,p.z);o.rotation.order='YXZ';o.rotation.y=Math.atan2(t.x,t.z);dom.push(o);m.one(p.x,-.02,p.z,.62,.09,.42,{ry:o.rotation.y,wear:.2,col:P.cream})}
  // Balance: one beam, one cube, and whatever people put on it
  m.one(2.5,-.02,-2.7,.62,.62,.62,{ry:.78,wear:.35,col:P.accent});const beam=make(b=>{b.rock.add(block(3.3,.18,.72,r,.35),put(0,0,0),P.cream);b.rock.add(block(.62,.62,.6,r,.35),put(-1.25,.17,0,.2),bright[1]);b.rock.add(block(.42,.42,.42,r,.35),put(1.0,.17,.05,.5),bright[2]);b.rock.add(block(.40,.36,.40,r,.35),put(1.38,.17,-.05,.1),bright[0]);b.rock.add(block(.30,.30,.30,r,.35),put(1.2,.55,0,.8),bright[4])});beam.position.set(2.5,.66,-2.7);m.solid(2.5,.5,-2.7,3.3,.6,.72);
  m.frame(-5.0,-3.0,-.02,{w:1.4,h:1.5,ry:.8});m.frame(5.0,2.6,-.05,{w:1.4,h:1.35,ry:-.7,broken:1});m.pillar(-1.2,-5.0,.3,1.7,.44,{wear:.6});
  for(const [x,z] of [[1.7,1.0],[-1.6,.9],[-5.2,2.6],[5.2,1.5],[-6.6,-1.0]]){m.pillar(x,z,-.05,.62,.22,{cap:false,wear:.4});lamp(x,.78,z);m.one(x,.96,z,.40,.10,.40,{ry:.2,wear:.3})}
  puzzle(k,-5.0,1.9,-.8);puzzle(k,4.9,1.6,-2.2,.36);puzzle(k,-.4,4.6,-5.0,.42);
  k.dress({bush:5,fern:12,rubble:7,cols:[P.ground[0],P.ground[1],P.leaf[2]]});
  ups.push((t)=>{mill.rotation.z=-t*.35;beam.rotation.z=.10*Math.sin(t*.6);for(const [o,h,q,a] of loose)o.position.y=h+a*Math.sin(t*.7+q);
    const T=t%16;dom.forEach((o,i)=>{const s=1+i*.13,up=10.5+i*.06,d=Math.max(0,Math.min(1,(T-s)/.42)),b=Math.max(0,Math.min(1,(T-up)/.8));o.rotation.x=(i===N-1?1.35:1.02)*d*d*(1-b*b*(3-2*b))})});
}

