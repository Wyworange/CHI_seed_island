/* Draws the three islands, the sea between them, the ideas growing on them, and the portals.
   Everything is modelled in island units. The game thinks in its own units (islandScale times larger), so the camera
   and every point that arrives here is divided by islandScale; a perspective picture does not change by that. */
import * as THREE from './three.module.min.js';
import { islands, islandScale, islandSpacing } from '../islands.mjs';
import { islandModel, settlePlants } from './navigation.mjs';
import { createPlantedTrees } from './planted-trees.mjs';
import { createPortals } from './world/portal.js';
import { sea, sky, SKY, cloudTint } from './world/sea-sky.js';
import { U, glowTexture, paint } from './world/paint.js';
import { ideaPlant, uN } from './world/energy.js';
import { nightNow } from './world/night.js';
import { IDS, PLACES } from './world/layout.js';

const C = hex => new THREE.Color(hex), clamp = THREE.MathUtils.clamp;
const S = islandScale;
/* Each island has its own hour: early morning, forenoon, late afternoon. */
const AIR = {
  map: { sky: ['#3a86c8', '#a4d6e8', '#e9f5f1'], fog: '#cfe8ec', cloud: '#ffffff', sun: [-13, 17, 11], focus: [0, 0, 0, 0] },
  cover: { sky: ['#4a9ad8', '#a9dcec', '#ffeed8'], fog: '#d6ecec', cloud: '#fffaf2', sun: [-13, 13, 12], focus: [0, 0, 0, 0] },
  spiral: { sky: ['#6fb2de', '#c4e2ee', '#ffeadb'], fog: '#e2eeee', cloud: '#fff6ef', sun: [-12, 14, 13], focus: [1, 0, 0, 1] },
  verdant: { sky: ['#2f8fb5', '#9fdccf', '#f1f8d8'], fog: '#cfeadb', cloud: '#fbfff0', sun: [-15, 15, 5], focus: [0, 1, 0, 1] },
  pinwheel: { sky: ['#2c3f9a', '#8f8fd8', '#ffc49a'], fog: '#c3a9cf', cloud: '#ffd9c4', sun: [-14, 8.5, 8], focus: [0, 0, 1, 1] },
};
/* The same places after dark. Each keeps its own hue, so an island is still known by its colour. */
const NIGHT = {
  map: { sky: ['#0a1238', '#1b2f66', '#33548c'], fog: '#1d3263', cloud: '#3a5590' },
  cover: { sky: ['#0a1238', '#1f3370', '#4a5f9c'], fog: '#223a6e', cloud: '#42598f' },
  spiral: { sky: ['#131238', '#3a2f68', '#7a4f7e'], fog: '#3a3364', cloud: '#5d4b80' },
  verdant: { sky: ['#071a38', '#12405e', '#2a6f78'], fog: '#17405a', cloud: '#2f6274' },
  pinwheel: { sky: ['#0b0d3a', '#28277a', '#5a48a4'], fog: '#282a68', cloud: '#4a4490' },
};
for (const night of Object.values(NIGHT)) Object.assign(night, { sky: night.sky.map(C), fog: C(night.fog), cloud: C(night.cloud) });
for (const air of Object.values(AIR)) {
  Object.assign(air, { sky: air.sky.map(C), fog: C(air.fog), cloud: C(air.cloud),
    sun: new THREE.Vector3(...air.sun).normalize(), focus: new THREE.Vector4(...air.focus) });
}
const plantPlacement = plant => plant.island + ':' + plant.id;
const offsetOf = id => { const { x, y, z } = islands[id]; return [x * islandSpacing, y * islandSpacing, z * islandSpacing]; };

export function createIslandRenderer({ treePreview = false, nativePlants = false } = {}) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  } catch {
    return null;
  }
  const graphic = renderer.domElement;
  graphic.className = 'island-renderer';
  graphic.setAttribute('aria-hidden', 'true');
  const coarse = window.matchMedia?.('(pointer: coarse)')?.matches ?? false;
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, coarse ? 1.25 : 1.5));
  // Shadows are drawn once, when the island or its plants change, and then simply kept.
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const scene = new THREE.Scene();
  const sun = new THREE.DirectionalLight('#ffffff', Math.PI);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(coarse ? 1536 : 4096);
  sun.shadow.bias = -.0006;
  sun.shadow.normalBias = .03;
  scene.add(sun, sun.target);

  const models = islands.map(island => islandModel(island.id));
  for (const model of models) scene.add(model.group);
  const clouds = sky(scene);
  sea(scene, Object.fromEntries(models.map((model, id) => [IDS[id], model.land.rects])));
  const trees = createPlantedTrees(scene);
  const portals = createPortals(scene);

  /* The seed in the visitor's hand is drawn over the world, so it never sinks into a nearby stone. */
  const hand = new THREE.Scene(), handSun = new THREE.DirectionalLight('#ffffff', Math.PI);
  hand.add(handSun, handSun.target);
  const seeds = new Map();
  function seedOf(kind, origin, ground, parent) {
    const key = kind + origin + ':' + ground;
    if (!seeds.has(key)) {
      const holder = new THREE.Group(), seed = ideaPlant({ origin: IDS[origin], glow: glowTexture(),
        skin: uniforms => paint(IDS[ground], { flat: true, side: THREE.DoubleSide, idea: uniforms }) });
      seed.set('held', -1e9, true);
      seed.root.position.y = -.25; // turn around its middle
      holder.add(seed.root);
      parent.add(holder);
      seeds.set(key, { holder, seed, key });
    }
    return seeds.get(key);
  }
  function showSeed(state, island, origin, pixels) {
    for (const { holder } of seeds.values()) holder.visible = false;
    if (!state) return;
    const show = (kind, parent, scale) => {
      const item = seedOf(kind, state.origin ?? island, island, parent);
      item.holder.visible = true;
      item.holder.scale.setScalar(scale);
      item.seed.update(elapsed, performance.now(), 0, pixels * scale);
      return item.holder;
    };
    if (state.held) {
      const holder = show('hand', hand, .165), reach = .62;
      const drop = -.5 * Math.tan(perspective.fov * Math.PI / 360) * reach + Math.sin(elapsed * 1.7) * .004;
      holder.position.set(0, drop, -reach).applyMatrix4(perspective.matrixWorld);
      holder.quaternion.copy(perspective.quaternion).multiply(new THREE.Quaternion().setFromEuler(
        new THREE.Euler(.25, .65 + Math.sin(elapsed * .8) * .25, -.22)));
    }
    if (state.flight) {
      const holder = show('air', scene, .30), [x, y, z] = state.flight.at;
      holder.position.set((x + origin[0]) / S, (y + origin[1]) / S, (z + origin[2]) / S);
      holder.quaternion.copy(perspective.quaternion).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-state.flight.turn, .6, .2)));
    }
  }

  const perspective = new THREE.PerspectiveCamera(52, 1, .05, 420);
  const overview = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 400);
  const pixelSize = new THREE.Vector2(), cameraForward = new THREE.Vector3();
  const pickRay = new THREE.Raycaster(), pickPoint = new THREE.Vector2();
  let previews = new Map(), viewIsland = 0;
  let last = 0, elapsed = 0, frameMs = 0;

  /* The light eases from one island's hour to the next while a visitor crosses. */
  let air = null, from = null, blend = 1, shadowFor = null;
  const now = { sky: [C(0), C(0), C(0)], fog: C(0), cloud: C(0), focus: new THREE.Vector4() };
  function setAir(name, instant) {
    if (air === name) return;
    from = { sky: now.sky.map(color => color.clone()), fog: now.fog.clone(), cloud: now.cloud.clone(), focus: now.focus.clone() };
    blend = instant || air === null ? 1 : 0;
    air = name;
  }
  const goal = { sky: [C(0), C(0), C(0)], fog: C(0), cloud: C(0), focus: null };
  let nightRead = -Infinity;
  function updateAir(delta) {
    const day = AIR[air], dark = NIGHT[air];
    if (Math.abs(elapsed - nightRead) > 20 || nightRead === -Infinity) { uN.value = nightNow(); nightRead = elapsed; }
    goal.sky.forEach((color, index) => color.lerpColors(day.sky[index], dark.sky[index], uN.value));
    goal.fog.lerpColors(day.fog, dark.fog, uN.value);
    goal.cloud.lerpColors(day.cloud, dark.cloud, uN.value);
    goal.focus = day.focus;
    blend = Math.min(1, blend + delta / 2.6);
    const k = blend * blend * (3 - 2 * blend);
    now.sky.forEach((color, index) => color.lerpColors(from.sky[index], goal.sky[index], k));
    now.fog.lerpColors(from.fog, goal.fog, k);
    now.cloud.lerpColors(from.cloud, goal.cloud, k);
    now.focus.lerpVectors(from.focus, goal.focus, k);
    SKY.uA.value.copy(now.sky[0]); SKY.uB.value.copy(now.sky[1]); SKY.uC.value.copy(now.sky[2]);
    cloudTint.value.copy(now.cloud); U.uFog.value.copy(now.fog); U.uFocus.value.copy(now.focus);
  }
  function updateShadow(force) {
    if (shadowFor === air && !force) return;
    shadowFor = air;
    const whole = air === 'map' || air === 'cover', reach = whole ? 32 : 14;
    const [x, y, z] = whole ? [0, 0, -1] : PLACES[air].pos;
    const camera = sun.shadow.camera;
    camera.left = camera.bottom = -reach; camera.right = camera.top = reach; camera.near = 1; camera.far = 90;
    camera.updateProjectionMatrix();
    sun.target.position.set(x, whole ? 0 : Math.min(y, 2), z);
    sun.position.copy(sun.target.position).addScaledVector(AIR[air].sun, 45);
    renderer.shadowMap.needsUpdate = true;
  }

  function drawGarden(island, origin, garden, pixels) {
    const time = performance.now();
    const present = new Set(garden.map(plantPlacement)), all = [...garden];
    for (const plant of previews.values()) {
      if (plant.island === island || present.has(plantPlacement(plant))) continue;
      const [x, y, z] = offsetOf(plant.island);
      all.push({ ...plant, x: plant.x + x - origin[0], y: plant.y + y - origin[1], z: plant.z + z - origin[2] });
    }
    trees.drawPlanted(island, all, origin, time, pixels);
  }

  function draw(canvas, width, height, camera, portal) {
    if (graphic.nextElementSibling !== canvas) canvas.before(graphic);
    renderer.getSize(pixelSize);
    if (pixelSize.x !== width || pixelSize.y !== height) renderer.setSize(width, height, false);
    const time = performance.now(), interval = last ? time - last : 0, delta = Math.min(.05, interval / 1000);
    if (interval > 0 && interval < 250) frameMs = frameMs ? frameMs * .9 + interval * .1 : interval;
    last = time;
    elapsed += reducedMotion?.matches ? 0 : delta;
    U.uTime.value = elapsed;
    updateAir(delta);
    U.uFogD.value = camera === overview ? .0014 : air === 'cover' ? .0032 : .0042;
    clouds.visible = camera === perspective;
    clouds.rotation.y = elapsed * .0016;
    for (const [id, model] of models.entries()) if (camera === overview || air === 'cover' || id === viewIsland || blend < 1 || (last * .06 | 0) % 3 === id) model.update(elapsed);
    portals.update(elapsed, delta, portal);
    updateShadow(trees.takeChanged());
    renderer.render(scene, camera);
    if (camera !== overview && [...seeds.values()].some(({ holder }) => holder.visible && holder.parent === hand)) {
      handSun.position.copy(camera.position).add(AIR[air].sun);
      handSun.target.position.copy(camera.position);
      renderer.autoClear = false;
      renderer.clearDepth();
      renderer.render(hand, camera);
      renderer.autoClear = true;
    }
  }

  /* Hits are tested against the islands' solid blocks and simple volumes for the plants, never the drawn triangles. */
  function rayFrom(x, y, width, height) {
    pickPoint.set(x / width * 2 - 1, 1 - y / height * 2);
    pickRay.setFromCamera(pickPoint, perspective);
    return pickRay.ray;
  }
  function plantHit({ origin, direction }, volume) {
    const dx = volume.x - origin.x, dz = volume.z - origin.z, flat = direction.x ** 2 + direction.z ** 2;
    const along = Math.max(0, (dx * direction.x + dz * direction.z) / Math.max(1e-6, flat));
    const y = origin.y + direction.y * along - volume.y;
    const miss = Math.hypot(origin.x + direction.x * along - volume.x, origin.z + direction.z * along - volume.z);
    // Below a mature crown only the trunk is in the way.
    const reach = y < volume.h * volume.crown ? Math.min(volume.r, .32) : volume.r;
    return y > -.05 && y < volume.h && miss < reach ? Math.max(0, along - Math.sqrt(Math.max(0, reach * reach - miss * miss)) * .8) : Infinity;
  }
  function hidden(x, y, width, height, depth, plantId) {
    const ray = rayFrom(x, y, width, height);
    const far = Math.max(0, depth / S / ray.direction.dot(cameraForward) - .06);
    const [ox, oy, oz] = offsetOf(viewIsland);
    const { origin, direction } = ray;
    if (models[viewIsland].rayDistance([origin.x * S - ox, origin.y * S - oy, origin.z * S - oz],
      [direction.x, direction.y, direction.z], far * S) < far * S) return true;
    return trees.volumes().some(volume => volume.id !== plantId && plantHit(ray, volume) < far);
  }

  return {
    treePreview, nativePlants,
    setPlantPreviews(records) {
      previews = new Map();
      for (const { id } of islands) {
        const list = records.filter(plant => plant.island === id).map(plant => ({ ...plant, x: plant.x * S, z: plant.z * S }));
        for (const plant of settlePlants(id, list)) previews.set(plantPlacement(plant), plant);
      }
    },
    metrics() {
      return frameMs ? { view: air === 'map' || air === 'cover' ? 'World View' : 'Player View', calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles, ms: frameMs } : null;
    },
    blocksPlantedMovement(island, plant, ...motion) { return trees.blocksPlanted(island, plant, ...motion); },
    sceneryPlants() { return []; },
    plantedStage(island, id) { return trees.stage(island, id); },
    tagIsOccluded: hidden,
    plantIsOccluded: hidden,
    pickTree(x, y, width, height) {
      if (!width || !height) return null;
      const ray = rayFrom(x, y, width, height);
      let best = null;
      for (const volume of trees.volumes()) {
        const distance = plantHit(ray, volume);
        if (Number.isFinite(distance) && (!best || distance < best.distance)) best = { distance, id: volume.id };
      }
      return best && !hidden(x, y, width, height, best.distance * S * ray.direction.dot(cameraForward), best.id) ? best.id : null;
    },
    player(canvas, { x, eye, z, yaw, pitch, island, width, height, focal, portal, seed }, artwork, garden) {
      if (!models[island]) return;
      const origin = offsetOf(island);
      viewIsland = island;
      setAir(IDS[island]);
      const horizontal = Math.cos(pitch);
      perspective.position.set((x + origin[0]) / S, (eye + origin[1]) / S, (z + origin[2]) / S);
      perspective.lookAt(perspective.position.x + Math.sin(yaw) * horizontal, perspective.position.y + Math.sin(pitch),
        perspective.position.z - Math.cos(yaw) * horizontal);
      perspective.fov = Math.atan(height / (2 * focal)) * 360 / Math.PI;
      perspective.aspect = width / height;
      perspective.updateProjectionMatrix();
      perspective.updateMatrixWorld();
      perspective.getWorldDirection(cameraForward);
      drawGarden(island, origin, garden, height * renderer.getPixelRatio());
      trees.lightFrom(perspective.position.x, perspective.position.z);
      showSeed(seed, island, origin, height * renderer.getPixelRatio());
      const walker = portal?.walker && { to: portal.walker.to, x: perspective.position.x, z: perspective.position.z };
      draw(canvas, width, height, perspective, { island, dest: portal?.dest, opening: portal?.opening, touch: portal?.touch, walker });
    },
    /** The opening picture: all three islands from low over the water, drifting slowly. `middle` is the centre of the
        part of the canvas that no panel covers. */
    cover(canvas, { width, height, middle = width / 2 }) {
      setAir('cover', true);
      const open = Math.min(middle, width - middle) * 2, narrow = open / height;
      const sway = Math.sin(elapsed * .07) * .10, back = Math.max(1, 1.78 / narrow), distance = 43 * back;
      const target = [1.2, 3.1, -4.5];
      perspective.position.set(target[0] + Math.sin(-.05 + sway) * distance, 5.4 * back + Math.sin(elapsed * .11) * .35, target[2] + Math.cos(-.05 + sway) * distance);
      perspective.fov = 38;
      perspective.aspect = width / height;
      perspective.lookAt(...target);
      perspective.setViewOffset(width, height, width / 2 - middle, 0, width, height);
      perspective.updateMatrixWorld();
      perspective.getWorldDirection(cameraForward);
      showSeed(null);
      drawGarden(null, [0, 0, 0], [], height * renderer.getPixelRatio());
      trees.lightFrom(0, 0);
      draw(canvas, width, height, perspective, {});
      perspective.clearViewOffset();
    },
    /** One island on its own, seen from outside. Used by Island Studio. */
    orbit(canvas, { island, target, yaw, pitch, distance, width, height, fov = 40 }) {
      viewIsland = island;
      setAir(IDS[island], true);
      perspective.position.set(target[0] + Math.sin(yaw) * Math.cos(pitch) * distance,
        Math.max(.4, target[1] + Math.sin(pitch) * distance), target[2] + Math.cos(yaw) * Math.cos(pitch) * distance);
      perspective.fov = fov;
      perspective.aspect = width / height;
      perspective.lookAt(...target);
      perspective.updateProjectionMatrix();
      perspective.updateMatrixWorld();
      perspective.getWorldDirection(cameraForward);
      showSeed(null);
      trees.lightFrom(...target);
      draw(canvas, width, height, perspective, {});
    },
    world(canvas, { width, height, yaw, pitch, scale, middle = width / 2 }) {
      setAir('map', true);
      const unit = islandSpacing / S / scale;
      overview.left = -middle * unit;
      overview.right = (width - middle) * unit;
      overview.top = height * .53 * unit;
      overview.bottom = -height * .47 * unit;
      const distance = 90;
      overview.position.set(Math.sin(yaw) * Math.cos(pitch) * distance, Math.sin(pitch) * distance,
        Math.cos(yaw) * Math.cos(pitch) * distance);
      overview.lookAt(0, 0, 0);
      overview.updateProjectionMatrix();
      drawGarden(null, [0, 0, 0], [], height * renderer.getPixelRatio());
      trees.lightFrom(0, 0);
      draw(canvas, width, height, overview, {});
    },
  };
}
