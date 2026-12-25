/* Colour and light. Everything on the islands is painted by one small shader: a shaded colour and a lit colour
   per island, a little brush noise, and a view below the waterline. */
import * as THREE from '../three.module.min.js';
import {PLACES,IDS} from './layout.js';
import {treeLight,treeHue,uN,IDEA} from './energy.js';
const V=(x,y,z)=>new THREE.Vector3(x,y,z), C=h=>new THREE.Color(h);
export const rng=seed=>{let s=seed>>>0;return()=>{s=(1664525*s+1013904223)>>>0;return s/4294967296}};
const lerp=THREE.MathUtils.lerp;
/* ---------- Palettes: one family of colours per world ---------- */
export const PAL={ // coral rose · jade green · cobalt and gold
  spiral:{stone:['#ec9c8e','#fbcab4','#fff0dc'],ground:['#f4767a','#ffb39a'],sand:'#fff0da',leaf:['#8c3f7d','#d4649a','#ffa3ac'],bloom:['#ff6a4d','#ffd36b','#fff3d6'],
    wood:['#b8566a','#f0a58c'],cream:'#fff7e6',warm:'#ffe0cc',rock:['#d98d98','#f3bfb4','#ffe9dc'],water:'#5ff0dc',accent:'#f23c1e'},
  verdant:{stone:['#128488','#4fc4a4','#ffe27a'],ground:['#22ab4c','#9be63f'],sand:'#f2e3b4',leaf:['#0b7f5c','#2fb768','#9be45c'],bloom:['#ffe14d','#fff6b0','#ff9d5c'],
    wood:['#9a5a2f','#dd9a4e'],cream:'#f6ffd2',warm:'#e6f2b0',rock:['#3f8479','#74ad92','#b9d9a2'],water:'#4cf2d0',accent:'#0fb36c'},
  pinwheel:{stone:['#3436c4','#4f58ee','#8a86ff'],ground:['#ff9f1a','#ffd23d'],sand:'#ffd9a3',leaf:['#ff8a1f','#ffb526','#ffe04d'],bloom:['#ff3d86','#ffe04d','#38d6ff'],
    wood:['#7a3f9a','#c763b0'],cream:'#fff1c4',warm:'#ffd9b0',rock:['#3a37b0','#5f62e6','#9a94ff'],water:'#2fd0ff',accent:'#ff3d6b'},
};
for(const p of Object.values(PAL))for(const k in p)p[k]=Array.isArray(p[k])?p[k].map(C):C(p[k]);

/* ---------- Light: painted light and shade, with a view below the waterline ---------- */
export const U={
  uTime:{value:0},uFog:{value:C('#cfe6ea')},uFogD:{value:.0042},
  uNight:uN,uNightS:uN,uTreeP:{value:treeLight},uTreeC:{value:treeHue},
  uFocus:{value:new THREE.Vector4(1,1,1,0)},
  uCen:{value:IDS.map(id=>new THREE.Vector2(PLACES[id].pos[0],PLACES[id].pos[2]))},
  uDeep:{value:['#1f9fc0','#05807a','#2330b4'].map(C)},uShal:{value:['#b4fbe4','#35e6a6','#3f86ff'].map(C)},
  uOpenD:{value:C('#1c7fa6')},uOpenS:{value:C('#49c3cc')},
};
export const SEA=`uniform float uNightS;uniform vec4 uFocus;uniform vec2 uCen[3];uniform vec3 uDeep[3],uShal[3],uOpenD,uOpenS;
void seaAt(vec2 p,out vec3 deep,out vec3 shal){float s=.35;deep=uOpenD*s;shal=uOpenS*s;
 for(int i=0;i<3;i++){float d=length(p-uCen[i]);float w=exp(-d*d/165.)*3.2+uFocus[i]*.9*uFocus.w;deep+=uDeep[i]*w;shal+=uShal[i]*w;s+=w;}deep/=s;shal/=s;deep=mix(deep,deep*vec3(.22,.28,.42),uNightS);shal=mix(shal,shal*vec3(.24,.32,.48),uNightS);}
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}`;

const LIGHT={
  spiral:{key:'#fff7ea',up:'#dcb2dc',low:'#9a6cbc'},
  verdant:{key:'#fffcd6',up:'#5cc4b4',low:'#176a86'},
  pinwheel:{key:'#ffe2bb',up:'#7f86ff',low:'#3a2bb0'},
};
export const lampPos=Array.from({length:10},()=>V(0,-99,0));
export function paint(id,{flat=false,side=THREE.FrontSide,leaf=false,glass=false,idea=null}={}){
  const m=new THREE.MeshLambertMaterial({vertexColors:true,flatShading:flat,side,transparent:glass,opacity:glass?.46:1,depthWrite:!glass});const L=LIGHT[id];
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,U,{uKey:{value:C(L.key)},uUp:{value:C(L.up)},uLow:{value:C(L.low)},uLamp:{value:lampPos},uLampOn:{value:id==='pinwheel'?1:0},uMist:{value:id==='verdant'?.42:0}});
    if(idea){Object.assign(s.uniforms,idea);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+IDEA.vertHead).replace('#include <begin_vertex>','#include <begin_vertex>\n'+IDEA.vert)}
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vW;')
      .replace('#include <fog_vertex>','#include <fog_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
    if(!flat&&!leaf)s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','float faceDirection=gl_FrontFacing?1.:-1.;vec3 fN=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));vec3 vN=normalize(vNormal);vec3 normal=normalize(mix(vN*(dot(vN,fN)<0.?-1.:1.),fN,.35));vec3 nonPerturbedNormal=normal;'); // facets stay visible, edges stay soft
    if(leaf)s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;float faceDirection=1.;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vW;uniform vec3 uKey,uUp,uLow,uFog,uLamp[10],uTreeP[6],uTreeC[6];uniform float uNight;uniform float uFogD,uTime,uLampOn,uMist;${SEA}`)
      .replace('#include <color_fragment>','#include <color_fragment>\nvec3 alb=diffuseColor.rgb;diffuseColor.rgb=vec3(1.);')
      .replace('#include <opaque_fragment>',`
float l=clamp(reflectedLight.directDiffuse.r,0.,1.);
vec3 wn=normalize((vec4(normal,0.)*viewMatrix).xyz);
float br=vn(vW.xz*1.3+vW.y*2.1)*.6+vn(vW.xz*4.1-vW.y*3.)*.4;           // broad brush variation
alb*=.93+.14*br;
vec3 shade=mix(uLow,uUp,smoothstep(-.6,1.,wn.y))*(.92+.16*br);
float lit=0.;for(int i=0;i<3;i++)lit=max(lit,smoothstep(10.5,3.5,length(vW.xz-uCen[i])));
vec3 c=alb*mix(shade,mix(mix(uUp,uKey,.55),uKey*1.04,lit),smoothstep(.04,.62,l+(br-.5)*.10));
vec3 vd=normalize(cameraPosition-vW);c+=alb*uUp*.34*pow(1.-abs(dot(wn,vd)),3.)*(.4+.6*max(0.,wn.y+.4));
c=mix(c,c*vec3(.20,.27,.50)+alb*vec3(.012,.02,.055),uNight);
for(int i=0;i<6;i++){vec3 q=uTreeP[i]-vW;float d2=dot(q,q);if(d2<16.){float a=(1.-d2/16.);c+=(alb*uTreeC[i]*mix(.22,1.15,uNight)+uTreeC[i]*.015)*a*a*(.45+.55*max(0.,dot(wn,normalize(q))));}}
if(uLampOn>.5)for(int i=0;i<10;i++){float d=distance(vW,uLamp[i]);c+=alb*vec3(1.,.50,.16)*1.5/(1.+d*d*2.6)*(.55+.45*max(0.,dot(wn,normalize(uLamp[i]-vW))));}
/*IDEA*/
if(vW.y<.02){vec3 dp,sh;seaAt(vW.xz,dp,sh);float k=-vW.y;
 c=mix(c*mix(vec3(1.),sh,.55),sh*(.62+.5*l),smoothstep(0.,.9,k)*.62);
 c=mix(c,dp,1.-exp(-max(0.,k-.15)*.42));c+=sh*.22*exp(-k*3.2);}
c=mix(c,uUp*mix(vec3(1.02),vec3(.12,.20,.36),uNight),uMist*smoothstep(4.4,-.1,vW.y)*step(0.,vW.y)*(1.-.35*l));
float fd=length(vW-cameraPosition);c=mix(c,uFog,1.-exp(-pow(fd*uFogD,2.)));
outgoingLight=c;
#include <opaque_fragment>`);
    if(idea)s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+IDEA.fragHead).replace('/*IDEA*/',IDEA.frag);
  };
  m.customProgramCacheKey=()=>'paint'+flat+side+leaf+glass+!!idea;
  return m;
}

/* ---------- Merge a pile of coloured parts into one mesh ---------- */
export class Bag{
  constructor(){this.p=[];this.n=[];this.c=[]}
  add(geo,matrix,colour){ // colour: Color, or (position, normal, sourceIndex) => Color
    const g=geo.index?geo.toNonIndexed():geo,P=g.attributes.position;if(!g.attributes.normal)g.computeVertexNormals();
    const N=g.attributes.normal,nm=new THREE.Matrix3().getNormalMatrix(matrix),a=V(),b=V(),flip=matrix.determinant()<0;
    for(let i=0;i<P.count;i++){const k=flip?i-(i%3)+[0,2,1][i%3]:i;
      a.fromBufferAttribute(P,k).applyMatrix4(matrix);b.fromBufferAttribute(N,k).applyMatrix3(nm).normalize();
      const c=typeof colour==='function'?colour(a,b,k,g):colour;this.p.push(a.x,a.y,a.z);this.n.push(b.x,b.y,b.z);this.c.push(c.r,c.g,c.b)}
    return this;
  }
  mesh(material,parent){if(!this.p.length)return null;const g=new THREE.BufferGeometry();
    for(const [k,v] of [['position',this.p],['normal',this.n],['color',this.c]])g.setAttribute(k,new THREE.Float32BufferAttribute(v,3));
    const m=new THREE.Mesh(g,material);m.castShadow=m.receiveShadow=true;parent.add(m);return m}
}
export const M=(x,y,z,sx=1,sy=sx,sz=sx,ry=0,rx=0,rz=0)=>new THREE.Matrix4().compose(V(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz)),V(sx,sy,sz));

const hash=(x,y)=>{const n=Math.sin(x*127.1+y*311.7)*43758.5453;return n-Math.floor(n)};
export const noise=(x,y)=>{const i=Math.floor(x),j=Math.floor(y);let u=x-i,v=y-j;u=u*u*(3-2*u);v=v*v*(3-2*v);return lerp(lerp(hash(i,j),hash(i+1,j),u),lerp(hash(i,j+1),hash(i+1,j+1),u),v)};

export const lump=[0,1,2].map(s=>{const g=new THREE.IcosahedronGeometry(1,2),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=1+.09*Math.sin(x*3.1+s*2)+.08*Math.cos(z*3.7+s)+.06*Math.sin(y*4+s*3);p.setXYZ(i,x*k,y*k,z*k)}g.computeVertexNormals();return g});
export const kitBags=()=>({rock:new Bag(),soft:new Bag(),thin:new Bag(),leaf:new Bag()});
export function pour(B,id,parent){B.rock.mesh(paint(id,{flat:true}),parent);B.soft.mesh(paint(id),parent);B.thin.mesh(paint(id,{side:THREE.DoubleSide}),parent);const l=B.leaf.mesh(paint(id,{side:THREE.DoubleSide,leaf:true}),parent);if(l)l.castShadow=false}
let glowTex;
// The server builds the same islands for its position checks and has no canvas to draw on.
export function glowTexture(){if(glowTex||typeof document==='undefined'||!document.createElement)return glowTex??null;const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext?.('2d');if(!x?.createRadialGradient)return null;const g=x.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.25,'rgba(255,255,255,.42)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,128,128);return glowTex=new THREE.CanvasTexture(c)}
export function glowSprite(color,opacity){const m=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTexture(),color,transparent:true,opacity,depthWrite:false,blending:THREE.AdditiveBlending}));m.renderOrder=4;return m}
export function pondMaterial(id){const P=PAL[id];return new THREE.ShaderMaterial({uniforms:{...U,a:{value:P.water},b:{value:P.cream}},transparent:true,depthWrite:false,side:THREE.DoubleSide,vertexShader:'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
  fragmentShader:`varying vec3 w;uniform vec3 a,b;uniform float uTime;${SEA}void main(){float n=vn(w.xz*2.2+uTime*.15),m=vn(vec2(w.x*8.,w.z*2.)+vec2(uTime*.1,-uTime*.9));vec3 c=mix(a*.78,a*1.05,smoothstep(.35,.6,n));c=mix(c,b,smoothstep(.78,.82,m)*.85);gl_FragColor=vec4(c*mix(vec3(1.),vec3(.24,.32,.5),uNightS),.84);
  #include <colorspace_fragment>
  }`})}
export function fallMaterial(){return new THREE.ShaderMaterial({uniforms:U,transparent:true,side:THREE.DoubleSide,depthWrite:false,vertexShader:'attribute vec2 st;varying vec2 u;void main(){u=st;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec2 u;uniform float uTime;${SEA}void main(){float n=vn(vec2(u.x*9.,u.y*1.5-uTime*1.6)),m=vn(vec2(u.x*20.,u.y*2.3-uTime*2.4));vec3 c=mix(vec3(.10,.66,.66),vec3(.92,1.,.97),step(.52,n*.6+m*.4));gl_FragColor=vec4(c*mix(vec3(1.),vec3(.30,.40,.6),uNightS),.9);
  #include <colorspace_fragment>
  }`})}
