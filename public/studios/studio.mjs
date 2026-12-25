import { createIslandRenderer } from '../island-kit/render.mjs';
import { PLACES } from '../island-kit/world/layout.js';
import { islandModel } from '../island-kit/navigation.mjs';
import { islands, islandScale, islandSpacing } from '../islands.mjs';

const id = islands.find(entry => entry.model === document.body.dataset.island)?.id;
const model = islandModel(id);
const canvas = document.getElementById('scene');
const hint = document.getElementById('hint');
const error = document.getElementById('error');
const orbitButton = document.getElementById('orbit');
const exploreButton = document.getElementById('explore');
const joystick = document.getElementById('joystick');
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

if (!model) throw new Error('Unknown island studio');

// The same renderer as the game: same stone, light, sea and sky.
const view = createIslandRenderer();
if (!view) {
  error.hidden = false;
  error.textContent = 'This island needs a browser with WebGL 2 enabled.';
  throw new Error('WebGL 2 is unavailable');
}
const { pos } = PLACES[model.land.id];
const target = [pos[0], pos[1] + .9, pos[2]];
const defaultDistance = 27;
let orbitYaw = .3, orbitPitch = .36, orbitDistance = defaultDistance;
let mode = 'orbit';
let {x, z, yaw, pitch} = model.spawn();
let feet = model.queryIsland(x,z,0).height;
let verticalSpeed = 0, grounded = true;
const eyeHeight = 1.05, bodyHeight = 1.12, radius = .13;
const maxStepUp = bodyHeight * .75, maxStepDown = bodyHeight / 2, stepTolerance = .00001;
const keys = new Set();
let joystickSide = 0, joystickAhead = 0, joystickPointer = null;
let dragging = null;

function setMode(next) {
  mode = next;
  document.body.classList.toggle('exploring', next === 'explore');
  orbitButton.setAttribute('aria-pressed', String(next === 'orbit'));
  exploreButton.setAttribute('aria-pressed', String(next === 'explore'));
  hint.textContent = next === 'orbit'
    ? 'Drag to orbit · Scroll to zoom'
    : matchMedia('(pointer: coarse)').matches
      ? 'Move with the joystick · Drag the view to look'
      : 'WASD to walk · Drag to look · Arrow keys also look';
  if (next === 'explore') canvas.focus({preventScroll:true});
}
orbitButton.addEventListener('click', () => setMode('orbit'));
exploreButton.addEventListener('click', () => setMode('explore'));
document.getElementById('reset').addEventListener('click', () => {
  if (mode === 'orbit') {
    orbitYaw = .3; orbitPitch = .36; orbitDistance = defaultDistance;
  } else {
    ({x, z, yaw, pitch} = model.spawn());
    feet = model.queryIsland(x,z,0).height;
    verticalSpeed = 0; grounded = true;
  }
});
document.getElementById('navigation').addEventListener('click', () => {
  const entry = islands[id];
  const manifest = {
    boundary: model.boundary(), gate: model.gate, solids: model.land.solids,
    runtime: {
      model: entry.model, islandScale, islandSpacing,
      islandPosition: model.group.position.toArray(), rotationY: model.group.rotation.y,
      player: {eyeHeight, bodyHeight, radius, maxStepUp, maxStepDown, speed:2.65},
      spawn: model.spawn(),
      collision: 'Use islandModel(id).floorHeight(), reachable() and blocksMovement().'
    }
  };
  const url = URL.createObjectURL(new Blob([JSON.stringify(manifest,null,2)],{type:'application/json'}));
  const link = document.createElement('a');
  link.href = url; link.download = `${entry.model}-navigation.json`; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

const floorAt=(px,pz,ceiling)=>model.floorHeight(px,pz,ceiling);
function moveTo(px,pz){
  if(px===x&&pz===z)return;
  const floor=floorAt(px,pz,feet+(grounded?maxStepUp+stepTolerance:.001));
  if(!Number.isFinite(floor)||!model.reachable(px,pz,floor))return;
  const step=grounded&&floor>=feet-maxStepDown?floor:feet;
  if(model.blocksMovement(x,z,px,pz,step,radius*.9,bodyHeight))return;
  x=px;z=pz;feet=step;
}
function updatePlayer(dt){
  const side=Number(keys.has('KeyD'))-Number(keys.has('KeyA'))+joystickSide;
  const ahead=Number(keys.has('KeyW'))-Number(keys.has('KeyS'))+joystickAhead;
  yaw+=(Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft')))*dt*1.8;
  pitch=clamp(pitch+(Number(keys.has('ArrowUp'))-Number(keys.has('ArrowDown')))*dt*1.6,-1.33,1.16);
  if(side||ahead){
    const speed=dt*2.65/Math.max(1,Math.hypot(side,ahead));
    moveTo(x+(Math.sin(yaw)*ahead+Math.cos(yaw)*side)*speed,z);
    moveTo(x,z+(-Math.cos(yaw)*ahead+Math.sin(yaw)*side)*speed);
  }
  verticalSpeed-=9.8*dt;
  const floor=floorAt(x,z,feet+.001);
  const nextFeet=feet+verticalSpeed*dt;
  grounded=nextFeet<=floor;
  if(grounded){feet=floor;verticalSpeed=0;}
  else feet=nextFeet;
  if(feet < -10){({x,z,yaw,pitch}=model.spawn());feet=model.queryIsland(x,z,0).height;verticalSpeed=0;grounded=true;}
}

canvas.addEventListener('pointerdown', event => {
  if (event.button !== 0 && event.pointerType !== 'touch') return;
  if (dragging) return;
  canvas.focus({preventScroll:true});
  dragging={id:event.pointerId,x:event.clientX,y:event.clientY,traveled:0};
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove', event => {
  if(dragging?.id!==event.pointerId)return;
  const dx=event.pointerType==='touch'?event.clientX-dragging.x:event.movementX;
  const dy=event.pointerType==='touch'?event.clientY-dragging.y:event.movementY;
  dragging.x=event.clientX;dragging.y=event.clientY;
  if(mode==='orbit'){
    orbitYaw-=dx*.005;orbitPitch=clamp(orbitPitch+dy*.005,.04,1.4);
  }else{
    dragging.traveled+=Math.abs(dx)+Math.abs(dy);
    if(dragging.traveled>4){
      yaw+=dx*.0035;pitch=clamp(pitch-dy*.0035,-1.33,1.16);
    }
  }
});
for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,event=>{
  if(dragging?.id===event.pointerId)dragging=null;
});
canvas.addEventListener('wheel',event=>{
  if(mode!=='orbit')return;
  event.preventDefault();
  orbitDistance=clamp(orbitDistance*Math.exp(event.deltaY*.001),13,60);
},{passive:false});
window.addEventListener('keydown',event=>{
  if(mode!=='explore'||event.altKey||event.ctrlKey||event.metaKey)return;
  if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(event.code)){
    keys.add(event.code);event.preventDefault();
  }
});
window.addEventListener('keyup',event=>keys.delete(event.code));
window.addEventListener('blur',()=>keys.clear());

function updateJoystick(event){
  const rect=joystick.getBoundingClientRect();
  const reach=rect.width*.31;
  const dx=(event.clientX-rect.left-rect.width/2)/reach;
  const dy=(event.clientY-rect.top-rect.height/2)/reach;
  const magnitude=Math.hypot(dx,dy);
  const factor=clamp((magnitude-.1)/.9,0,1)/Math.max(magnitude,.001);
  joystickSide=dx*factor;joystickAhead=-dy*factor;
  joystick.style.setProperty('--x',`${joystickSide*reach}px`);
  joystick.style.setProperty('--y',`${-joystickAhead*reach}px`);
}
joystick.addEventListener('pointerdown',event=>{
  if(joystickPointer!==null)return;
  joystickPointer=event.pointerId;joystick.setPointerCapture(event.pointerId);updateJoystick(event);
});
joystick.addEventListener('pointermove',event=>{if(joystickPointer===event.pointerId)updateJoystick(event);});
for(const type of ['pointerup','pointercancel','lostpointercapture'])joystick.addEventListener(type,event=>{
  if(joystickPointer!==event.pointerId)return;
  joystickPointer=null;joystickSide=joystickAhead=0;
  joystick.style.removeProperty('--x');joystick.style.removeProperty('--y');
});

let last=0;
function draw(now){
  requestAnimationFrame(draw);
  const dt=last?Math.min(.045,(now-last)/1000):0;
  last=now;
  const width=canvas.clientWidth,height=canvas.clientHeight;
  if(!width||!height)return;
  if(mode==='orbit'){
    view.orbit(canvas,{island:id,target,yaw:orbitYaw,pitch:orbitPitch,distance:orbitDistance,width,height});
  }else{
    updatePlayer(dt);
    view.player(canvas,{x,eye:feet+eyeHeight,z,yaw,pitch,island:id,width,height,focal:Math.max(height*.77,width*.48)},null,[]);
  }
}
requestAnimationFrame(draw);
