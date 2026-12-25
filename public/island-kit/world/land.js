/* One island: geometry, moving parts, and the solid blocks the game walks on. No canvas or document is needed. */
import * as THREE from '../three.module.min.js';
import {mason,put,block} from './blocks.js';
import {health,sustain,games} from './worlds.js';
import {buildStage} from './portal.js';
import {PLACES} from './layout.js';
import {PAL,rng,M,noise,lump,kitBags,pour,glowSprite,glowTexture,pondMaterial,fallMaterial,lampPos} from './paint.js';
const V=(x,y,z)=>new THREE.Vector3(x,y,z),lerp=THREE.MathUtils.lerp,TAU=Math.PI*2;
const BUILD={spiral:health,verdant:sustain,pinwheel:games};
const mix=(a,b,t)=>a.clone().lerp(b,Math.max(0,Math.min(1,t)));
// Grass: a few bent blades, two triangles and a tip each
function grass(B,x,y,z,r,{n=6,h=.16,root,tip,spread=.2}={}){
  for(let i=0;i<n;i++){const px=x+(r()-.5)*spread,pz=z+(r()-.5)*spread,a=r()*TAU,H=h*(.6+r()*.8),w=.018+H*.062,b=H*(.2+r()*.5),dx=Math.cos(a),dz=Math.sin(a);
    const P=[[-w,0,0],[w,0,0],[-w*.7,.55,.3],[w*.7,.55,.3],[0,1,1]].map(([s,t,o])=>[px-dz*s+dx*b*o,y+H*t-.01,pz+dx*s+dz*b*o,t]);
    for(const k of [0,1,3,0,3,2,2,3,4]){const q=P[k],c=mix(root,tip,q[3]);B.leaf.p.push(q[0],q[1],q[2]);B.leaf.n.push(dx*.25,.95,dz*.25);B.leaf.c.push(c.r,c.g,c.b)}}
}
const FLOWER=(()=>{const pos=[];for(let i=0;i<4;i++){const a=i*Math.PI/2,c=Math.cos(a)*.05,s=Math.sin(a)*.05;pos.push(0,0,0,c-s*.7,.012,s+c*.7,c+s*.7,.012,s-c*.7)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.computeVertexNormals();return g})();

function raise(id,world,lamps,ups){
  const P=PAL[id],B=kitBags(),r=rng({spiral:8,verdant:21,pinwheel:77}[id]),sea=-PLACES[id].pos[1];
  const tip=id==='pinwheel'?P.leaf[2]:id==='spiral'?P.leaf[2]:P.ground[1];
  const tuftAt=(x,y,z,n,h)=>grass(B,x,y,z,r,{n,h,root:P.ground[0],tip,spread:.22,flower:null});
  const grassy=(x,y,z,w,d,rim)=>{const n=Math.round(w*d*(id==='verdant'?5:3.2));for(let i=0;i<n;i++)tuftAt(x+(r()-.5)*w*.96,y-.02,z+(r()-.5)*d*.96,4,id==='verdant'?.17:.12);if(r()<.4){const a=r()*TAU;for(let i=0;i<3;i++){const px=x+Math.cos(a)*w*.3+(r()-.5)*.25,pz=z+Math.sin(a)*d*.3+(r()-.5)*.25;B.thin.add(FLOWER,M(px,y+.10+r()*.08,pz,.9+r()*.6,1,.9+r()*.6,r()*6),P.bloom[r()*3|0])}}};
  const m=mason({B,r,P,id,lump,grassy}),solids=m.solids;
  const make=f=>{const g=new THREE.Group(),b=kitBags();f(b);pour(b,id,g);world.add(g);return g};
  const falls=(a,b,w,sag=.35)=>{const n=12,pos=[],st=[];const L=Math.hypot(b[1]-a[1],b[2]-a[2]);const at=(s,t)=>[lerp(a[0],b[0],t)+(s-.5)*w*(1+.12*t),lerp(a[1],b[1],t*t*(sag>.1?1:0)+t*(sag>.1?0:1)),lerp(a[2],b[2],sag>.1?1-(1-t)**2:t)];
    for(let i=0;i<n;i++)for(const [s,t] of [[0,i],[0,i+1],[1,i+1],[0,i],[1,i+1],[1,i]]){pos.push(...at(s,t/n));st.push(s,t/n*L)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('st',new THREE.Float32BufferAttribute(st,2));const k=new THREE.Mesh(g,fallMaterial());k.renderOrder=3;world.add(k);
    if(sag>.1){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTexture(),color:'#eafff8',transparent:true,opacity:.7,depthWrite:false}));s.position.set(b[0],b[1]+.12,b[2]);s.scale.setScalar(w*2.1);s.renderOrder=4;world.add(s)}};
  const free=(rim)=>{const t=m.tops[r()*m.tops.length|0];return t&&(!rim||t.rim)?t:m.tops[r()*m.tops.length|0]};
  const dress=({bush,fern,rubble,cols})=>{ // soft things and rubble collect along edges and in corners
    for(let i=0;i<bush;i++){const t=free(true),sx=r()<.5?-1:1;if(t.w<.6)continue;m.bush(t.x+sx*t.w*.34,t.y-.05,t.z+(r()-.5)*t.d*.8,.16+r()*.22,cols)}
    for(let i=0;i<fern;i++){const t=free(true),sx=r()<.5?-1:1;if(t.w<.6)continue;m.fern(t.x+sx*t.w*.36,t.y-.02,t.z+(r()-.5)*t.d*.8,.26+r()*.26,cols)}
    for(let i=0;i<rubble;i++){const t=free(true);m.rubble(t.x+(r()-.5)*t.w,t.y,t.z+(r()-.5)*t.d,1+(r()*3|0),.5,.30)}
    for(let i=0;i<rubble*1.2;i++){const t=free(true),a=Math.atan2(t.z,t.x),k=.6+r()*1.6;m.rubble(t.x+Math.cos(a)*k,sea-.10,t.z+Math.sin(a)*k,1,.4,.7)}};
  BUILD[id]({world,m,B,P,r,make,sea,noise,ups,falls,dress,glow:glowSprite,water:pondMaterial(id),tufts:()=>null,lamp:(x,y,z)=>lamps.push([x,y,z])});
  buildStage({id,m,B,P,place:PLACES[id].gate,sea,lump});
  return {B,m};
}
export function createLand(id){
  const group=new THREE.Group(),lamps=[],ups=[];group.name='Island '+id;
  const {B,m}=raise(id,group,lamps,ups);pour(B,id,group);
  const {pos,rot}=PLACES[id];group.position.set(...pos);group.rotation.y=rot;group.updateMatrixWorld(true);
  lamps.forEach(([x,y,z],i)=>{lampPos[i].copy(V(x,y,z).applyMatrix4(group.matrixWorld));
    const b=new THREE.Mesh(new THREE.BoxGeometry(.24,.3,.24),new THREE.MeshBasicMaterial({color:'#fff0b8'}));b.position.set(x,y,z);group.add(b);
    const s=glowSprite('#ff9d3d',.6);s.position.set(x,y,z);s.scale.setScalar(1.5);group.add(s)});
  return {id,group,solids:m.solids,tops:m.tops,rects:m.rects,sea:-pos[1],update(t){for(const u of ups)u(t)}};
}
