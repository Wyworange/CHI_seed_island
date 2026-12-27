/* The sea all three islands share, and the sky above it */
import * as THREE from '../three.module.min.js';
import {block,put} from './blocks.js';
import {PLACES} from './layout.js';
import {U,SEA,rng} from './paint.js';
import {uN} from './energy.js';
const C=h=>new THREE.Color(h);
/* ---------- Sea ---------- */
function shoreTexture(lands){ // distance to every shore, so foam and shallows follow the coast
  const S=400,W=72,d=new Float32Array(S*S).fill(1e3),k=S/W;
  const cv=document.createElement('canvas');cv.width=cv.height=S;const c2=cv.getContext('2d',{willReadFrequently:true});c2.fillStyle='#fff';
  for(const [id,R] of Object.entries(lands)){const p=PLACES[id],sea=-p.pos[1];c2.setTransform(k*Math.cos(p.rot),-k*Math.sin(p.rot),k*Math.sin(p.rot),k*Math.cos(p.rot),(p.pos[0]+W/2)*k,(p.pos[2]+W/2)*k);for(const [x,z,w,e,y0,y1] of R)if(y0<sea&&y1>sea)c2.fillRect(x-w/2,z-e/2,w,e)}
  const im=c2.getImageData(0,0,S,S).data;for(let i=0;i<S*S;i++)if(im[i*4]>127)d[i]=0;
  const rel=(i,j,w)=>{if(d[j]+w<d[i])d[i]=d[j]+w};
  for(let y=1;y<S;y++)for(let X=1;X<S-1;X++){const i=y*S+X;rel(i,i-1,1);rel(i,i-S,1);rel(i,i-S-1,1.414);rel(i,i-S+1,1.414)}
  for(let y=S-2;y>=0;y--)for(let X=S-2;X>0;X--){const i=y*S+X;rel(i,i+1,1);rel(i,i+S,1);rel(i,i+S+1,1.414);rel(i,i+S-1,1.414)}
  const o=new Uint8Array(S*S*4);for(let i=0;i<S*S;i++){const v=Math.min(255,d[i]/k*32);o[i*4]=v;o[i*4+3]=255}
  const t=new THREE.DataTexture(o,S,S);t.magFilter=t.minFilter=THREE.LinearFilter;t.needsUpdate=true;return t;
}
export function sea(root,lands){
  const g=new THREE.PlaneGeometry(400,400);g.rotateX(-Math.PI/2);
  const floor=new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms:U,vertexShader:'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
    fragmentShader:`varying vec3 w;uniform vec3 uFog;uniform float uFogD;${SEA}void main(){vec3 d,s;seaAt(w.xz,d,s);float f=length(w-cameraPosition);gl_FragColor=vec4(mix(d,uFog,1.-exp(-pow(f*uFogD,2.))),1.);
    #include <colorspace_fragment>
    }`}));floor.position.y=-15;root.add(floor);
  const top=new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms:{...U,uShore:{value:shoreTexture(lands)}},transparent:true,depthWrite:false,
    vertexShader:'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
    fragmentShader:`varying vec3 w;uniform vec3 uFog;uniform float uFogD,uTime;uniform sampler2D uShore;${SEA}
    void main(){vec3 dp,sh;seaAt(w.xz,dp,sh);vec2 p=w.xz,uv=p/72.+.5;float in01=step(0.,uv.x)*step(uv.x,1.)*step(0.,uv.y)*step(uv.y,1.);
    float d=mix(8.,texture2D(uShore,clamp(uv,0.,1.)).r*8.,in01),t=uTime;
    vec2 q=p+vec2(vn(p*.5+t*.12),vn(p*.5-t*.1+9.))*1.2;float d2=d+(vn(p*.9+t*.05)-.5)*1.1;
    vec3 c=mix(sh,dp,smoothstep(.2,1.3,d2)*.34+smoothstep(1.7,2.3,d2)*.3+smoothstep(3.3,4.2,d2)*.36);   // stepped, painted shallows
    float a=mix(.16,.62,smoothstep(0.,5.,d2));
    float patchy=vn(q*.16+3.);c=mix(c,sh,smoothstep(.55,.62,patchy)*.16);c=mix(c,dp*.86,smoothstep(.44,.38,patchy)*.16);
    vec2 r=vec2(q.x*.9,q.y*3.);float dash=vn(r*1.25+t*.1);float gate=vn(p*.14+t*.03);
    float fleck=smoothstep(.84,.87,dash)*smoothstep(.56,.64,gate)*(1.-smoothstep(38.,75.,length(w-cameraPosition)));
    float e=d+(vn(p*2.6+t*.25)-.5)*.34;
    float foam=smoothstep(.20,.13,e)+ .75*smoothstep(.07,.03,abs(e-.62-.10*sin(t*.55)))*smoothstep(.36,.5,vn(p*1.4-t*.08));
    float ww=clamp(max(foam,fleck*.85),0.,1.);
    vec3 v=normalize(cameraPosition-w);float fr=pow(1.-max(0.,v.y),4.);c=mix(c,uFog,fr*.45);a=mix(a,1.,fr*.6);
    c=mix(c,vec3(.95,1.,.98)*mix(vec3(1.),vec3(.20,.32,.52),uNightS),ww);a=max(a,ww*.92);
    float f=length(w-cameraPosition),k=1.-exp(-pow(f*uFogD,2.));gl_FragColor=vec4(mix(c,uFog,k),max(a,k));
    #include <colorspace_fragment>
    }`}));top.renderOrder=2;root.add(top);
}

/* ---------- Sky, and clouds stacked from the same cut blocks as the islands ---------- */
export const SKY={uA:{value:C('#2f78c0')},uB:{value:C('#9fd0e6')},uC:{value:C('#e6f3f0')}};
export const cloudTint={value:C('#ffffff')};
export function sky(root){
  const s=new THREE.Mesh(new THREE.SphereGeometry(180,32,20),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{...SKY,uNight:uN},
    vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 d;uniform vec3 uA,uB,uC;uniform float uNight;uint hs(uint n){n=(n<<13U)^n;return n*(n*n*15731U+789221U)+1376312589U;}
    void main(){vec3 D=normalize(d);float h=D.y;vec3 c=mix(uC,uB,smoothstep(.0,.16,h));c=mix(c,uA,smoothstep(.12,.62,h));
    if(uNight>.01&&h>.02){ // a few square stars, cut like everything else
      vec3 a=abs(D);float m=max(a.x,max(a.y,a.z));vec2 q=(m==a.y?D.xz:m==a.x?D.zy:D.xy)/m*24.;float face=m==a.y?0.:m==a.x?(D.x>0.?1.:2.):(D.z>0.?3.:4.);
      vec2 i=floor(q);uint n=hs(uint(int(i.x)+64)+uint(int(i.y)+64)*137U+uint(face)*20011U);float r=float(n&1023U)/1023.;
      if(r>.80){vec2 o=vec2(float((n>>10)&255U),float((n>>18)&255U))/255.*.7+.15,e=abs(fract(q)-o);float size=.030+.045*smoothstep(.93,1.,r);
        c+=vec3(.62,.74,.95)*step(max(e.x,e.y),size)*(.35+.65*fract(r*37.))*uNight*smoothstep(.02,.22,h);}}
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
    }`}));s.renderOrder=-2;root.add(s);
  const g=new THREE.Group();root.add(g);const r=rng(6),p=[],n=[],q=[];
  const add=(geo,m)=>{geo.applyMatrix4(m);const P=geo.attributes.position,N=geo.attributes.normal;for(let i=0;i<P.count;i++){p.push(P.getX(i),P.getY(i),P.getZ(i));n.push(N.getX(i),N.getY(i),N.getZ(i));q.push(k)}};let k=0;
  for(let i=0;i<13;i++){const a=i/13*2*Math.PI+r()*.3,R=108+r()*26,y=9+r()*r()*26,W=16+r()*20,X=Math.sin(a)*R,Z=-Math.cos(a)*R,c=5+(r()*4|0);k=r();
    // a wide low base, then smaller blocks piled towards the middle
    for(let j=0;j<c;j++){const t=(j+.5)/c*2-1,h=(1-t*t)*W*.30+2.2+r()*1.6,w=W/c*2.1*(.8+r()*.5),o=t*W*.62;add(block(w,h,w*(.5+r()*.3),r,.55),put(X+Math.cos(a)*o,y-r()*1.2,Z+Math.sin(a)*o,-a+(r()-.5)*.35))}
    for(let j=0;j<2;j++){const o=(r()-.5)*W*.5;add(block(W*.26,W*.15,W*.2,r,.6),put(X+Math.cos(a)*o,y+W*.24+r()*2,Z+Math.sin(a)*o,-a+(r()-.5)*.6))}
    for(let j=0;j<3;j++){const o=(r()-.5)*W*2.0;add(block(W*(.12+r()*.22),.9+r()*.9,2.4,r,.5),put(X+Math.cos(a)*o,y-1.6-r()*2.4,Z+Math.sin(a)*o,-a))}}
  const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.Float32BufferAttribute(p,3));G.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));G.setAttribute('k',new THREE.Float32BufferAttribute(q,1));
  const m=new THREE.Mesh(G,new THREE.ShaderMaterial({uniforms:{...SKY,uTint:cloudTint},
    vertexShader:'attribute float k;varying vec3 vN,vP;varying float vK;void main(){vN=normal;vP=position;vK=k;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 vN,vP;varying float vK;uniform vec3 uA,uB,uC,uTint;void main(){vec3 N=normalize(vN);float l=clamp(dot(N,normalize(vec3(-.55,.72,.42)))*.5+.5,0.,1.),h=normalize(vP).y;
    vec3 dark=mix(uB,uTint,.38),c=mix(dark,uTint,smoothstep(.30,.86,l));vec3 air=mix(uC,uB,smoothstep(.0,.16,h));c=mix(c,air,.05+.16*vK+.24*smoothstep(.10,.02,h));gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
    }`}));m.frustumCulled=false;m.renderOrder=-1;g.add(m);
  return g;
}
