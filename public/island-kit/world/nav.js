/* Walking, standing and planting, worked out from the solid blocks themselves.
   All lengths are in island units; the navigation module converts to and from the game's scale. */
import { PERSON } from './layout.js';
const STEP=PERSON.body*.75, FOOT=.115, BODY=PERSON.body, CELL=.2, DROP=1.6;

export function createNav({solids,sea},start){
  const grid=new Map(),key=(i,j)=>i*4096+j;
  const cover=solids.map(b=>({X:Math.abs(b.c)*b.w+Math.abs(b.s)*b.d,Z:Math.abs(b.s)*b.w+Math.abs(b.c)*b.d}));
  solids.forEach((b,n)=>{const {X,Z}=cover[n],m=.3;for(let i=Math.floor(b.x-X-m);i<=Math.floor(b.x+X+m);i++)for(let j=Math.floor(b.z-Z-m);j<=Math.floor(b.z+Z+m);j++){const k=key(i,j);if(!grid.has(k))grid.set(k,[]);grid.get(k).push(b)}});
  const none=[],near=(x,z)=>grid.get(key(Math.floor(x),Math.floor(z)))??none;
  // Horizontal distance from a point to a block's footprint; negative inside
  const gap=(b,x,z)=>{const dx=x-b.x,dz=z-b.z,u=Math.abs(dx*b.c-dz*b.s)-b.w,v=Math.abs(dx*b.s+dz*b.c)-b.d;return u>0&&v>0?Math.hypot(u,v):Math.max(u,v)};
  function top(x,z,ceiling=Infinity,r=0){let y=-Infinity;for(const b of near(x,z))if(b.y1<=ceiling&&b.y1>y&&b.y1>sea-.02&&gap(b,x,z)<=r)y=b.y1;return y}
  function topBlock(x,z){let best=null;for(const b of near(x,z))if(b.y1>sea&&(!best||b.y1>best.y1)&&gap(b,x,z)<=0)best=b;return best}
  // Does a body standing at (x,z) with its feet at `feet` touch anything? Moving out of a block is always allowed.
  function hits(x,z,feet,{r=FOOT,height=BODY,skin=.045,from}={}){
    for(const b of near(x,z)){if(b.y1<=feet+skin||b.y0>=feet+height)continue;const g=gap(b,x,z);if(g<r&&!(from&&g>gap(b,from[0],from[1])+1e-7))return true}return false}
  /* Places a visitor can reach AND come back from. Everything else is treated as the edge, so nobody gets stuck. */
  let safe;
  function survey(){
    if(safe)return safe;
    let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;solids.forEach((b,n)=>{x0=Math.min(x0,b.x-cover[n].X);x1=Math.max(x1,b.x+cover[n].X);z0=Math.min(z0,b.z-cover[n].Z);z1=Math.max(z1,b.z+cover[n].Z)});
    const I0=Math.floor(x0/CELL),J0=Math.floor(z0/CELL),W=Math.ceil(x1/CELL)-I0+1,H=Math.ceil(z1/CELL)-J0+1,cells=new Array(W*H),nodes=[];
    for(let j=0;j<H;j++)for(let i=0;i<W;i++){const x=(I0+i)*CELL,z=(J0+j)*CELL,ys=new Set();for(const b of near(x,z))if(b.y1>sea-.02&&gap(b,x,z)<=FOOT)ys.add(b.y1);
      const list=[];for(const y of [...ys].sort((a,b)=>a-b)){if(hits(x,z,y,{r:.05}))continue;const p=list.at(-1);if(p&&y-p.y<.03){p.y=y;continue}const n={i,j,x,z,y,out:[],in:[],n:nodes.length};nodes.push(n);list.push(n)}cells[j*W+i]=list}
    for(const n of nodes)for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){const i=n.i+a,j=n.j+b;if(i<0||j<0||i>=W||j>=H)continue;let to=null;for(const q of cells[j*W+i])if(q.y<=n.y+STEP&&(!to||q.y>to.y))to=q;
      if(!to||to.y<n.y-DROP)continue;if(to.y>n.y+.05&&hits(n.x,n.z,to.y,{r:.05}))continue;n.out.push(to);to.in.push(n)}
    const flood=(from,edge)=>{const seen=new Uint8Array(nodes.length),q=from.slice();for(const n of q)seen[n.n]=1;while(q.length)for(const m of q.pop()[edge])if(!seen[m.n]){seen[m.n]=1;q.push(m)}return seen};
    const at=(x,z,y)=>{let best=null;for(const n of nodes){const d=Math.hypot(n.x-x,n.z-z)+Math.abs(n.y-y)*2;if(!best||d<best[0])best=[d,n]}return best[1]};
    const root=at(...start),A=flood([root],'out'),B=flood([root],'in');
    const good=cells.map(l=>l.filter(n=>A[n.n]&&B[n.n]).map(n=>n.y));
    return safe={good,I0,J0,W,H,nodes:nodes.filter(n=>A[n.n]&&B[n.n]),total:nodes.length};
  }
  function levels(x,z){const s=survey(),i=Math.round(x/CELL)-s.I0,j=Math.round(z/CELL)-s.J0;return i<0||j<0||i>=s.W||j>=s.H?none:s.good[j*s.W+i]}
  // Is the floor at height y, here, part of the reachable ground?
  function reachable(x,z,y){for(const [a,b] of [[0,0],[1,0],[-1,0],[0,1],[0,-1]])for(const h of levels(x+a*CELL,z+b*CELL))if(Math.abs(h-y)<.34)return true;return false}
  function ground(x,z,r=.02){let y=-Infinity;for(const b of near(x,z))if(b.y1>y&&b.y1>sea&&gap(b,x,z)<=r&&reachable(x,z,b.y1)&&!hits(x,z,b.y1,{r:.03}))y=b.y1;return y}
  // An idea needs open sky and flat, uncluttered ground under it. Seams between two level blocks are fine.
  const around=[[0,0],[.15,0],[-.15,0],[0,.15],[0,-.15]];
  function openGround(x,z,y){for(const [a,b] of around){let best=null;for(const q of near(x+a,z+b))if(q.y1>sea&&(!best||q.y1>best.y1)&&gap(q,x+a,z+b)<=.05)best=q;if(!best||best.kind!=='ground'||Math.abs(best.y1-y)>.07)return false}return true}
  function plantable(x,z){const y=top(x,z,Infinity,.05);if(!Number.isFinite(y)||!openGround(x,z,y)||!reachable(x,z,y))return false;return !hits(x,z,y,{r:.16,skin:.12,height:1.2})}
  // Every open planting spot on a fine grid, worked out once.
  let open;const openPoints=()=>open??=survey().nodes.filter(n=>plantable(n.x,n.z)&&Math.abs(top(n.x,n.z,Infinity,.05)-n.y)<.08).map(n=>[n.x,n.z,n.y]);
  function ray(o,d,far){ // distance along the ray to the first block, or Infinity
    let t=0;const step=.12;while(t<far){const x=o[0]+d[0]*t,y=o[1]+d[1]*t,z=o[2]+d[2]*t;for(const b of near(x,z))if(y>b.y0&&y<b.y1&&gap(b,x,z)<-.02)return t;t+=step}return Infinity}
  const hull=(()=>{const P=solids.filter(b=>b.y1>sea).map(b=>[b.x,b.z]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]),c=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]),half=L=>{const h=[];for(const p of L){while(h.length>1&&c(h.at(-2),h.at(-1),p)<=0)h.pop();h.push(p)}h.pop();return h};return [...half(P),...half([...P].reverse())]})();
  return {sea,openPoints,top,hits,ground,plantable,reachable,ray,survey,levels,boundary:()=>hull.map(p=>p.slice())};
}
