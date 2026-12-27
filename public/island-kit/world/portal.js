/* Portals, and the bridges that exist only under someone's feet.
   One gate per island. It turns towards the island the visitor is looking at and takes on that island's colour.
   Touched with access: a ring of light runs out from the fingertip, the surface keeps rolling, then it opens.
   Touched without access: the gate does nothing at all; the game shows its locked-bridge prompt instead. */
import * as THREE from '../three.module.min.js';
import {V,put,block,mason} from './blocks.js';
import {PLACES,IDS,STAGE,pathHeight} from './layout.js';
import {PAL,rng,lump,kitBags,pour,glowSprite} from './paint.js';
const TAU=Math.PI*2,clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),ease=x=>{x=clamp(x);return x*x*(3-2*x)},pop=x=>{x=clamp(x)-1;return 1+2.2*x*x*x+1.2*x*x};
export const HUE={spiral:['#ff4d2e','#ffc9a3'],verdant:['#06b878','#c4ffcf'],pinwheel:['#3a5cff','#bfe2ff']};
const SURF={vert:`varying vec2 p;uniform vec2 uAt;uniform float uT,uOpen;
float roll(float r,float t){float ring=exp(-pow((r-t*1.9)*3.2,2.))*exp(-t*.55);float after=sin(r*8.5-t*5.2)*exp(-r*.35)*smoothstep(.45,1.3,t)*exp(-max(0.,t-1.3)*.30);return ring*1.1+after*.42;}
void main(){p=position.xy;vec3 q=position;q.z+=roll(length(p-uAt),uT)*.13*step(0.,uT);gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);}`,
frag:`varying vec2 p;uniform vec2 uAt;uniform float uT,uOpen,uTime,uKind;uniform vec3 uHue,uHot;
float h21(vec2 p){uvec2 q=uvec2(ivec2(p))*uvec2(1597334677u,3812015801u);return float((q.x^q.y)*1597334677u)/4294967295.;} // whole numbers: neighbouring cells always agree, so no seams
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float inside(vec2 p){ // distance to the frame, positive inside, one outline per island
  if(uKind<.5){float w=.80*(1.-smoothstep(1.2,2.75,p.y)*.98);return min(w-abs(p.x),p.y+.05);}
  if(uKind<1.5){float w=p.y<1.72?.82:.62;return min(w-abs(p.x),2.14-p.y);}
  return 1.12-(abs(p.x)+abs(p.y-1.36))*.98;}
void main(){float d=inside(p);if(d<-.10)discard;vec2 c=vec2(0.,1.25);float r=length(p-uAt),R=length((p-c)*vec2(1.25,.9)),a=atan(p.y-c.y,p.x),t=max(0.,uT),on=step(0.,uT);
  float ring=exp(-pow((r-t*1.9)*5.,2.))*exp(-t*.5)*on;
  float after=(.5+.5*sin(r*8.5-t*5.2))*exp(-r*.30)*smoothstep(.45,1.3,t)*exp(-max(0.,t-1.3)*.30)*on;
  float q=R+.07*sin(a*3.+uTime*.6)+.05*vn(vec2(a*2.,uTime*.4));                 // open: slow, uneven rings, like light in deep water
  float bands=smoothstep(.55,.95,vn(vec2(q*7.-uTime*.9,a*.8+3.)))*.8+smoothstep(.75,1.,sin(q*17.-uTime*1.7))*.45;
  float edge=exp(-max(0.,d)*9.),k=uOpen;
  float L=edge*(.16+.75*k)+ring*1.4+after*.75+bands*k*(.35+.65*smoothstep(.1,.75,R));
  vec3 col=mix(uHue*.55,uHue*1.15,clamp(L*1.3,0.,1.));col=mix(col,uHot,clamp(L-.55,0.,1.));
  gl_FragColor=vec4(col,clamp(.05+.46*k+L*.85,0.,.95));
  #include <colorspace_fragment>
}`};
function frame(kind,b,P,r,m){ // every gate is a ring of separately cut stones
  const one=(x,y,z,w,h,d,rz=0,col,wear=.4)=>b.rock.add(block(w,h,d,r,wear),put(x,y,z,0,0,rz),col??m.tone());
  if(kind===0){ // Health: two sides that lean together and hold each other up
    for(const s of [-1,1]){let y=-.05;for(let i=0;i<7;i++){const t=i/7,x=s*(1.02-.98*Math.pow(clamp((y-1.05)/1.95),1.55)),h=.46-.012*i;one(x,y,0,.40-.022*i,h,.56-.03*i,s*.62*Math.pow(clamp((y-.9)/2),1.1),i===5?P.accent:i===2?P.bloom[0]:undefined);y+=h*.955}}
    one(0,2.78,0,.42,.52,.44,.785,P.accent,.3);for(const s of [-1,1]){one(s*1.30,-.05,.05,.42,.62,.5,-s*.12);one(s*1.52,-.05,.2,.34,.32,.4)}
  }else if(kind===1){ // Sustainability: courses of small stones, each one reaching a little further in
    for(const s of [-1,1]){let y=-.05;for(let i=0;i<8;i++){const h=.27+r()*.05,x=y<1.72?1.02:.86;one(s*x,y,0,.50+r()*.10,h,.58+r()*.08,0,i===5?P.accent:undefined,.5);if(r()<.5)one(s*(x+.40),y,.05,.32,h*.9,.44,0,undefined,.6);y+=h*.98}}
    one(0,2.10,0,2.35,.34,.62,.0,undefined,.5);one(-.1,2.42,0,1.25,.28,.52,0,undefined,.55);m.mossOn(b,-.05,2.42,0,2.1,.6);m.mossOn(b,-.1,2.68,0,1.05,.5);
  }else{ // Games: cubes set on their corner around an open square
    const R=1.36,n=5;for(let e=0;e<4;e++)for(let i=0;i<n;i++){const a=[[0,1],[1,0],[0,-1],[-1,0]],[x0,y0]=a[e],[x1,y1]=a[(e+1)%4],t=i/n,x=(x0+(x1-x0)*t)*R,y=1.36+(y0+(y1-y0)*t)*R,s=i?.36:.50;one(x,y-s/2,i%2?.05:-.03,s,s,s*(i?1.25:1.1),i?.785:.785,i===0?[P.leaf[2],P.bloom[0],P.accent,P.water][e]:i===3?P.cream:undefined,.28)}
    for(const s of [-1,1]){one(s*.52,-.05,0,.44,.36,.6);one(s*.88,-.05,.1,.34,.22,.44,0,P.leaf[1])}
  }}
/* The stage a portal stands on, and the slabs that lead out to it. Built with the island, so it is walked on like the rest. */
export function buildStage({id,m,P,place,sea}){
  const [ox,y,oz]=place.local,yaw=place.localYaw,c=Math.cos(yaw),s=Math.sin(yaw),at=(x,z)=>[ox+x*c+z*s,oz-x*s+z*c],r=rng(91+IDS.indexOf(id));
  const one=(x,Y,z,w,h,d,o={})=>{const [X,Z]=at(x,z);m.one(X,Y,Z,w,h,d,{...o,ry:(o.ry??0)+yaw});if(Y<sea&&Y+h>sea)m.rects.push([X,Z,w*.9,d*.9,Y,Y+h])},pillar=(x,z,y0,y1,k,o)=>{const [X,Z]=at(x,z);m.pillar(X,Z,y0,y1,k,o)};
  const raised=id==='verdant';
  for(let i=0;i<9;i++){const a=i*TAU/9,top=y-.06-(i%3)*.05,deep=raised?.8:top-sea+1.6;one(Math.sin(a)*1.32,top-deep,Math.cos(a)*1.32,.98,deep,.98,{ry:a,wear:.45});
    if(i%3===1){const [X,Z]=at(Math.sin(a)*1.4,Math.cos(a)*1.4);m.moss(X,top,Z,.8,.7)}}
  if(raised){one(0,y-.7,0,2.2,.7,2.2,{wear:.2});for(const [a,b] of [[-1,-1],[1,-1],[-1,1],[1,1],[0,-.1]])pillar(a*.95,b*.95,sea-2,y-.68,.48,{wear:.5})}else one(0,sea-1.6,0,2.2,y-sea+1.6,2.2,{wear:.2});
  for(let i=0;i<5;i++)one((r()-.5)*.25,y-1.0,-2.1-i*.78,1.35,.97+(r()-.5)*.05,.72,{ry:(r()-.5)*.1,wear:.5});
  for(const k of [-1,1])pillar(k*1.7,-1.35,y-1.2,y+.72,.30,{wear:.5});
}
const RISE=2.5,SINK=2.9; // how far around the visitor's feet the bridge exists
/* The gates, their surfaces, and the stones of the three possible bridges */
export function createPortals(root){
  const gates={};
  for(const [kind,id] of IDS.entries()){
    const P=PAL[id],r=rng(191+kind),m=mason({B:kitBags(),r,P,id,lump,grassy(){}}),{x,y,z,yaw}=PLACES[id].gate;
    m.mossOn=(b,X,Y,Z,w,d)=>b.rock.add(block(w,.09,d,r,.7),put(X,Y,Z),P.ground[1]);
    const turn=new THREE.Group();turn.position.set(x,y,z);turn.rotation.y=yaw;root.add(turn);const b=kitBags();frame(kind,b,P,r,m);pour(b,id,turn);
    const U={uAt:{value:new THREE.Vector2(0,1)},uT:{value:-1},uOpen:{value:0},uTime:{value:0},uKind:{value:kind},uHue:{value:new THREE.Color(HUE[id][0])},uHot:{value:new THREE.Color(HUE[id][1])}};
    const geo=new THREE.PlaneGeometry(2.4,3.1,36,44);geo.translate(0,1.42,0);
    const skin=new THREE.Mesh(geo,new THREE.ShaderMaterial({uniforms:U,vertexShader:SURF.vert,fragmentShader:SURF.frag,transparent:true,depthWrite:false,side:THREE.DoubleSide}));skin.renderOrder=4;turn.add(skin);
    const air=glowSprite(HUE[id][0],0);air.material.blending=THREE.NormalBlending;air.position.y=1.35;air.scale.setScalar(5);air.renderOrder=3;turn.add(air);
    gates[id]={id,turn,U,air,pos:V(x,y,z),face:yaw,home:yaw,dest:null,since:-1};
  }
  const ways=[];
  for(const [i,j] of [[0,1],[0,2],[1,2]]){const A=gates[IDS[i]],Z=gates[IDS[j]],d=Z.pos.clone().sub(A.pos),L=Math.hypot(d.x,d.z),ry=Math.atan2(d.x,d.z),r=rng(300+i*7+j),span=L-STAGE*2+.2,n=Math.round(span/.66),list=[];
    for(let k=0;k<n;k++){const u=STAGE-.1+(k+.5)*span/n,s=u/L,mine=k<n/2?IDS[i]:IDS[j],P=PAL[mine],b=kitBags(),m=mason({B:b,r,P,id:mine,lump,grassy(){}}),w=1.3+r()*.35,h=.30+r()*.16;
      m.one(0,-h,0,w,h,span/n*.985,{wear:.35});if(r()<.35)m.moss((r()-.5)*.3,0,0,w*.6,.5);if(r()<.4)m.one((r()<.5?-1:1)*w*.46,-.04,0,.2,.24+r()*.2,.3,{wear:.6});
      const g=new THREE.Group();pour(b,mine,g);const p=A.pos.clone().addScaledVector(d,s);p.y=pathHeight(A.pos.y,Z.pos.y,s);g.position.copy(p);g.rotation.y=ry;g.visible=false;root.add(g);list.push({g,u,p,off:(r()-.5)*1.4,tilt:(r()-.5)*1.1,k:0})}
    ways.push({a:i,b:j,from:A.pos,dx:d.x/L,dz:d.z/L,L,list})}
  return {gates,
    // state: { island, dest, opening, touch:{x,y,id}, walker:{x,z,to} } in world units; walker is null when nobody is on a bridge
    update(t,dt,{island,dest,opening=0,touch,walker}={}){
      for(const [i,id] of IDS.entries()){const g=gates[id],here=i===island,far=walker&&walker.to===i&&!here,to=here?dest:far?island:null;
        if(to!=null&&to!==g.dest){const o=IDS[to],q=gates[o].pos;g.dest=to;g.face=Math.atan2(q.x-g.pos.x,q.z-g.pos.z);g.U.uHue.value.set(HUE[o][0]);g.U.uHot.value.set(HUE[o][1]);g.air.material.color.set(HUE[o][0])}
        let d=g.face-g.turn.rotation.y;d=Math.atan2(Math.sin(d),Math.cos(d));g.turn.rotation.y+=d*(1-Math.exp(-dt*3));
        if(here&&touch&&touch.id!==g.touch){g.touch=touch.id;g.since=0;g.U.uAt.value.set(touch.x,touch.y)}
        if(far&&!g.far){const w=ways.find(w=>(w.a===i&&w.b===island)||(w.b===i&&w.a===island)),u=(walker.x-w.from.x)*w.dx+(walker.z-w.from.z)*w.dz,left=w.a===i?u:w.L-u;if(left<4.6){g.far=true;g.since=0;g.U.uAt.value.set(0,.8)}}
        if(!far&&!here)g.far=false;
        const want=here?opening:g.far?1:0;g.U.uOpen.value+=(want-g.U.uOpen.value)*(1-Math.exp(-dt*3.2));
        if(g.since>=0){g.since+=dt;if(g.since>9)g.since=-1}g.U.uT.value=g.since;g.U.uTime.value=t;
        g.air.material.opacity=.30*g.U.uOpen.value+(g.since>=0?.22*Math.exp(-g.since*.8):0)}
      // A stone rises just ahead of the foot and lets go a little after it
      for(const w of ways){const on=walker&&(walker.to===w.a||walker.to===w.b)&&(island===w.a||island===w.b),u=on?(walker.x-w.from.x)*w.dx+(walker.z-w.from.z)*w.dz:0,out=on&&walker.to===w.b;
        for(const b of w.list){const ahead=out?b.u-u:u-b.u,up=on&&ahead<RISE&&ahead>-SINK;
          if(!up&&b.k===0)continue;b.k=clamp(b.k+(up?dt/.55:-dt/1.05));b.g.visible=b.k>.004;if(!b.g.visible){b.k=0;continue}const e=up?pop(b.k):ease(b.k);
          b.g.position.set(b.p.x+(1-e)*b.off,b.p.y-(1-e)*1.7,b.p.z);b.g.rotation.z=(1-e)*b.tilt;b.g.rotation.x=(1-e)*b.tilt*.6;b.g.scale.setScalar(.15+.85*Math.max(.01,e))}}
    }};
}
