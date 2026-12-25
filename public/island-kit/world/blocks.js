/* Everything solid is a box first. Boxes are stacked on a loose grid, then cut: edges shaved, corners knocked off. */
import * as THREE from '../three.module.min.js';
export const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const TAU=Math.PI*2,mix=(a,b,t)=>a.clone().lerp(b,Math.max(0,Math.min(1,t)));
export const put=(x,y,z,ry=0,rx=0,rz=0,s=1)=>new THREE.Matrix4().compose(V(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz,'YXZ')),V(s,s,s));

// Slice a convex solid (a list of polygons) with a plane n·p = d and keep the inner side.
function slice(polys,n,d){
  const out=[],rim=[];
  for(const P of polys){const Q=[];for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length],u=n.dot(a)-d,v=n.dot(b)-d;if(u<=0)Q.push(a);if((u<0&&v>0)||(u>0&&v<0)){const p=a.clone().lerp(b,u/(u-v));Q.push(p);rim.push(p)}}if(Q.length>2)out.push(Q)}
  if(rim.length>2){const c=rim.reduce((s,p)=>s.add(p),V(0,0,0)).multiplyScalar(1/rim.length),x=V(n.y,n.z,n.x).cross(n).normalize(),y=V(0,0,0).crossVectors(n,x);
    const s=rim.map(p=>[Math.atan2(p.clone().sub(c).dot(y),p.clone().sub(c).dot(x)),p]).sort((a,b)=>a[0]-b[0]),cap=[];for(const [,p] of s)if(!cap.length||cap.at(-1).distanceToSquared(p)>1e-7)cap.push(p);if(cap.length>2)out.push(cap)}
  return out;
}
// A cut block, w × h × d, standing on y = 0. wear 0 = crisp, 1 = badly broken.
export function block(w,h,d,r,wear=.4){
  const x=w/2,z=d/2,c=[[-x,0,-z],[x,0,-z],[x,0,z],[-x,0,z],[-x,h,-z],[x,h,-z],[x,h,z],[-x,h,z]].map(p=>V(...p));
  let P=[[0,1,2,3],[7,6,5,4],[4,5,1,0],[5,6,2,1],[6,7,3,2],[7,4,0,3]].map(f=>f.map(i=>c[i].clone()));
  const m=Math.min(w,h,d),n=V();
  for(const [a,b,k] of [[1,1,0],[-1,1,0],[0,1,1],[0,1,-1],[1,0,1],[-1,0,1],[1,0,-1],[-1,0,-1]]){ // shave the edges, never quite evenly
    n.set(a+(r()-.5)*.16,b+(r()-.5)*.16,k+(r()-.5)*.16).normalize();const e=Math.min(.09,m*.13)*(.45+r()*1.1),q=V(a*x,b?h:h/2,k*z);P=slice(P,n.clone(),n.dot(q)-e*.72)}
  const cuts=(wear*3.2+r()*wear*1.6)|0;
  for(let i=0;i<cuts;i++){const a=r()<.5?-1:1,b=r()<.78?1:-1,k=r()<.5?-1:1;n.set(a*(.55+r()),b*(.25+r()*.55),k*(.55+r())).normalize();const q=V(a*x,b>0?h:0,k*z);P=slice(P,n.clone(),n.dot(q)-m*(.08+r()*.26*(.4+wear)))}
  const pos=[];for(const f of P)for(let i=1;i<f.length-1;i++)pos.push(...f[0].toArray(),...f[i].toArray(),...f[i+1].toArray());
  // face outwards
  const o=V(0,h/2,0),A=V(),B=V(),C=V(),N=V();for(let i=0;i<pos.length;i+=9){A.fromArray(pos,i);B.fromArray(pos,i+3);C.fromArray(pos,i+6);N.crossVectors(B.clone().sub(A),C.clone().sub(A));if(N.dot(A.clone().sub(o))<0)for(let k=0;k<3;k++)[pos[i+3+k],pos[i+6+k]]=[pos[i+6+k],pos[i+3+k]]}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.computeVertexNormals();return g;
}
// Moss or grass lying on a block: a thin slab with a torn outline that hangs a little over the edge.
export function turf(w,d,r,{thick=.09,over=.05,bite=.22}={}){
  const s=new THREE.Shape(),pts=[],step=.17,W=w/2+over,D=d/2+over,side=(ax,az,bx,bz)=>{const L=Math.hypot(bx-ax,bz-az),n=Math.max(2,Math.round(L/step)),nx=(bz-az)/L,nz=-(bx-ax)/L;let hold=0;for(let i=0;i<n;i++){const t=i/n;if(i%2===0||r()<.4)hold=r()**2*bite;pts.push([ax+(bx-ax)*t-nx*hold,az+(bz-az)*t-nz*hold])}};
  side(-W,-D,W,-D);side(W,-D,W,D);side(W,D,-W,D);side(-W,D,-W,-D);
  pts.forEach(([a,b],i)=>s[i?'lineTo':'moveTo'](a,b));const g=new THREE.ExtrudeGeometry(s,{depth:thick,bevelEnabled:true,bevelSize:.018,bevelThickness:.022,bevelSegments:1});g.rotateX(Math.PI/2);g.translate(0,thick*.62,0);return g;
}

/* A builder that carries the bags, the random source and the colours of one island */
export function mason({B,r,P,id,lump,grassy}){
  let k=9;const cut=()=>{k=(1664525*k+1013904223)>>>0;return k/4294967296}; // leaves are cut with their own numbers, so the stones stay where they are
  const rects=[],tops=[],solids=[]; // rects cut the water line, tops are the places one can stand
  const tone=(lift=0)=>mix(P.stone[1],r()<.5?P.stone[0]:P.stone[2],r()*.75).offsetHSL(0,0,lift+(r()-.5)*.035);
  const M={rects,tops,solids,tone,
    // What the game stands on and bumps into. `kind` is 'ground' where an idea can take root.
    solid(x,y,z,w,h,d,{ry=0,rz=0,kind='stone'}={}){
      if(Math.abs(rz)<.12){solids.push({x,z,y0:y,y1:y+h,w:w/2,d:d/2,c:Math.cos(ry),s:Math.sin(ry),kind});return M}
      for(let i=0;i<5;i++){const t=(i+.5)/5,k=-Math.sin(rz)*h*t,H=h*Math.cos(rz);solids.push({x:x+k*Math.cos(ry),z:z-k*Math.sin(ry),y0:y+H*i/5,y1:y+H*(i+1)/5,w:w/2/Math.cos(rz),d:d/2,c:Math.cos(ry),s:Math.sin(ry),kind:'lean'})}return M},
    one(x,y,z,w,h,d,{ry=0,rx=0,rz=0,wear=.4,col,kind}={}){if(kind!=='loose'&&h>.09)M.solid(x,y,z,w,h,d,{ry,rz,kind});B.rock.add(block(w,h,d,r,wear),put(x,y,z,ry,rx,rz),col??tone());return M},
    moss(x,y,z,w,d,o={}){const c=mix(P.ground[0],P.ground[1],.25+r()*.6);B.rock.add(turf(w,d,r,o),put(x,y,z,o.ry??0),c);return M},
    // A platform: the rectangle is tiled with slabs of mixed sizes at slightly different heights.
    deck([x0,z0,x1,z1],top,{thick=.8,solid=false,green=.5,torn=.35,unit=.78,base,step=.07,col,wear=.35,hole}={}){
      const nx=Math.max(1,Math.round((x1-x0)/unit)),nz=Math.max(1,Math.round((z1-z0)/unit)),ux=(x1-x0)/nx,uz=(z1-z0)/nz,used=new Set(),key=(i,j)=>i*99+j;
      for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const e=Math.min(i,j,nx-1-i,nz-1-j),x=x0+(i+.5)*ux,z=z0+(j+.5)*uz;if(e===0&&r()<torn||(hole&&hole(x,z)))used.add(key(i,j))}
      for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){if(used.has(key(i,j)))continue;let a=1,b=1;const free=(p,q)=>p<nx&&q<nz&&!used.has(key(p,q));
        if(r()<.55&&free(i+1,j))a=2;if(r()<.55&&free(i,j+1)&&(a===1||free(i+1,j+1)))b=2;for(let p=0;p<a;p++)for(let q=0;q<b;q++)used.add(key(i+p,j+q));
        const w=a*ux,d=b*uz,x=x0+(i+a/2)*ux,z=z0+(j+b/2)*uz,t=top+Math.round((r()-.5)*3)*step,rim=i===0||j===0||i+a>=nx||j+b>=nz;
        const bottom=solid?(base??-9):t-thick*(.8+r()*.5);let y=t,first=true;
        while(y>bottom+.02){let h=solid?.55+r()*.75:t-bottom;if(first&&!solid)h=t-bottom;h=Math.min(h,y-bottom);if(h<.18)h=y-bottom;const s=first?.985:.93+r()*.10;if(first||rim||!solid)M.one(x+(first?0:(r()-.5)*.1),y-h,z+(first?0:(r()-.5)*.1),w*s,h+.01,d*s,{ry:(r()-.5)*.03,wear:rim?wear:wear*.4,col,kind:first&&Math.min(w,d)>.6?'ground':'stone'});y-=h;first=false;if(!rim&&solid)break}
        rects.push([x,z,w,d,bottom,t]);tops.push({x,z,w,d,y:t,rim});
        if(r()<green){M.moss(x,t,z,w,d,{over:rim?.07:.02,bite:r()<.35?.34:.16});grassy(x,t+.06,z,w,d,rim)}}
      return M},
    pillar(x,z,y0,y1,s,{wear=.4,cap=true,col}={}){let y=y0;while(y<y1-.02){let h=Math.min(y1-y,.7+r()*1.1);if(y1-y-h<.3)h=y1-y;M.one(x+(r()-.5)*.03,y,z+(r()-.5)*.03,s*(.94+r()*.08),h+.01,s*(.94+r()*.08),{ry:(r()-.5)*.05,wear,col});y+=h}
      if(cap){M.one(x,y1-.24,z,s*1.35,.24,s*1.35,{wear:.3,col});M.one(x,y0,z,s*1.3,.26,s*1.3,{wear:.45,col})}rects.push([x,z,s,s,y0,y1]);return M},
    // Post and lintel; broken frames lose a post or half the beam.
    frame(x,z,y,{w=1.7,h=1.7,s=.34,ry=0,broken=0,col}={}){const c=Math.cos(ry),q=-Math.sin(ry),k=w/2;M.pillar(x-c*k,z-q*k,y,y+h,s,{col});if(broken<2)M.pillar(x+c*k,z+q*k,y,y+h*(broken?.45:1),s,{cap:!broken,col});
      if(!broken)M.one(x,y+h,z,w+s*2.1,s*1.05,s*1.25,{ry,wear:.55,col});else M.one(x-c*k*.55,y+h,z-q*k*.55,w*.55+s,s*1.05,s*1.25,{ry,wear:.8,col});return M},
    stair(a,b,width,{rail=0,under=true,wear=.35}={}){const A=V(...a),D=V(...b).sub(A),n=Math.max(2,Math.round(Math.abs(D.y)/.19)),L=Math.hypot(D.x,D.z),ry=Math.atan2(D.x,D.z);
      for(let i=0;i<n;i++){const t=(i+.5)/n,x=A.x+D.x*t,z=A.z+D.z*t,y=A.y+D.y*(D.y<0?i/n:(i+1)/n)-(D.y<0?Math.abs(D.y)/n:0),h=under?.34+r()*.12:.2;M.one(x,y-h,z,width*(.95+r()*.08),h,L/n*1.35,{ry:ry+(r()-.5)*.03,wear:wear*(r()<.25?2:.8)});tops.push({x,z,w:width,d:L/n,y,rim:true});if(r()<.16)M.moss(x,y,z,width*.5,L/n*.9,{ry,over:.03})}
      if(rail)for(const s of rail===2?[-1,1]:[1]){const k=Math.max(2,Math.round(L/1.0));for(let i=0;i<=k;i++){const t=i/k;M.one(A.x+D.x*t+Math.cos(ry)*s*width*.56,A.y+D.y*t-.25,A.z+D.z*t-Math.sin(ry)*s*width*.56,.17,.85+(r()-.5)*.25,.17,{ry,wear:.4})}}return M},
    rubble(x,y,z,n,spread,size=.3){for(let i=0;i<n;i++){const s=size*(.35+r()*.9);M.one(x+(r()-.5)*spread,y-s*.12,z+(r()-.5)*spread,s*(.8+r()*.6),s*(.6+r()*.6),s*(.8+r()*.5),{ry:r()*3,rx:(r()-.5)*.35,rz:(r()-.5)*.35,wear:.8,kind:'loose'})}return M},
    // Soft things: rounded bushes, broad leaves, hanging strands
    bush(x,y,z,s,cols=P.leaf){const n=2+(r()*3|0);for(let i=0;i<n;i++){const a=r()*TAU,o=i?s*.55:0,k=s*(i?.55+r()*.25:.85);const turn=(r()*3|0)+r()*6,c=V(x+Math.cos(a)*o,y-.03,z+Math.sin(a)*o),h=k*1.35;
      B.rock.add(block(k*1.75,h,k*1.6,cut,.75),put(c.x,c.y,c.z,turn,(cut()-.5)*.16,(cut()-.5)*.16),p=>mix(cols[0],cols[2],((p.y-c.y)/h)*1.05))}return M},
    fern(x,y,z,s,cols=P.leaf){const n=5+(r()*3|0),a0=r()*6;for(let i=0;i<n;i++){const a=a0+i*TAU/n+(r()-.5)*.3,L=s*(.8+r()*.4),c=Math.cos(a),q=Math.sin(a),p=[[0,.02,0],[.45,.42,.30],[.45,.42,-.30],[1,.30,0]].map(([u,v,w])=>V(x+(c*u-q*w)*L,y+v*L,z+(q*u+c*w)*L)),g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([p[0],p[2],p[1],p[1],p[2],p[3]].flatMap(v=>v.toArray()),3));g.computeVertexNormals();const cc=mix(cols[1],cols[2],r());B.thin.add(g,new THREE.Matrix4(),v=>mix(cols[0],cc,Math.hypot(v.x-x,v.z-z)/L*1.4))}return M},
    vine(x,y,z,L,nx=0,nz=0){const n=Math.round(L/.13);for(let i=0;i<n;i++){const k=.10*(1-.55*i/n)*(.8+r()*.5),px=x+nx*.05+(r()-.5)*.05,pz=z+nz*.05+(r()-.5)*.05;B.rock.add(block(k*1.7,.105,k*1.2,cut,.5),put(px,y-i*.125-.06,pz,i*.6+x*3),mix(P.leaf[1],P.leaf[2],r()))}return M},
  };
  return M;
}
