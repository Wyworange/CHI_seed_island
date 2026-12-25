/* Where the three islands stand in one sea. World units here; the game multiplies them by islandScale.
   Sea level is y = 0. The human measure behind every opening, stair and tree is PERSON: a visitor's eye and
   body height. The game is first person, so nobody is ever drawn. */
import { islands, islandScale, islandSpacing } from '../../islands.mjs';
export const PERSON={eye:1.05/islandScale,body:1.12/islandScale};
export const IDS=islands.map(island=>island.model);
const turn={spiral:-1.1872,verdant:-.031,pinwheel:1.1267}; // which side of each island faces the open water in the middle
const deck={spiral:.72,verdant:1.85,pinwheel:.86},reach={spiral:9.4,verdant:9.2,pinwheel:9.4},middle=[1.7,-1.8];
export const PLACES={};
for(const island of islands){
  const id=island.model,k=islandSpacing/islandScale,pos=[island.x*k,island.y*k,island.z*k],rot=turn[id],c=Math.cos(rot),s=Math.sin(rot);
  const dx=middle[0]-pos[0],dz=middle[1]-pos[2],L=Math.hypot(dx,dz),x=pos[0]+dx/L*reach[id],z=pos[2]+dz/L*reach[id],yaw=Math.atan2(dx,dz);
  // The portal stage, in world and in the island's own coordinates
  const X=x-pos[0],Z=z-pos[2];
  PLACES[id]={pos,rot,gate:{x,y:deck[id],z,yaw,local:[X*c-Z*s,deck[id]-pos[1],X*s+Z*c],localYaw:yaw-rot}};
}
export const STAGE=1.75; // radius of a portal stage
const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
/* The path a bridge takes between two stages, from 0 (first stage) to 1 (second) */
export function pathHeight(y0,y1,s){return y0+(y1-y0)*ease((s-.12)/.76)+Math.sin(s*Math.PI)*.30*ease(s/.1)*ease((1-s)/.1)}
