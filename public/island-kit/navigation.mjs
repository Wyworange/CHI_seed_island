/* The three islands as the game walks on them. Geometry and solid blocks come from ./world; this module turns
   island units into the game's units and answers: how high is the floor, is the way blocked, can an idea grow here? */
import { islands, islandScale } from '../islands.mjs';
import { createLand } from './world/land.js';
import { createNav } from './world/nav.js';
import { PLACES } from './world/layout.js';

const models = new Map();
// Where a visitor first stands, and what they look at: the heart of each island.
const homeViews = {
  spiral: { from: [3.5, 1.9], target: [-2.6, -.7], pitch: .06 },
  verdant: { from: [.0, 2.1], target: [-2.4, -2.2], pitch: .04 },
  pinwheel: { from: [4.0, .1], target: [-3.0, -1.7], pitch: .10 },
};

export function islandModel(id) {
  if (models.has(id)) return models.get(id);
  const island = islands.find(entry => entry.id === id);
  if (!island) return null;
  const { rot, gate } = PLACES[island.model];
  const cos = Math.cos(rot), sin = Math.sin(rot);
  const land = createLand(island.model);
  const nav = createNav(land, [gate.local[0], gate.local[2], gate.local[1]]);
  const localToIsland = (x, z) => [(x * cos + z * sin) * islandScale, (-x * sin + z * cos) * islandScale];
  const toLocal = (x, z) => [(x * cos - z * sin) / islandScale, (x * sin + z * cos) / islandScale];
  const up = value => value * islandScale, down = value => value / islandScale;

  let openGround;
  const model = {
    id, group: land.group, land, localToIsland, toLocal,
    seaLevel: up(nav.sea),
    /** The portal stage, relative to the island's centre. */
    gate: { x: up(gate.x - PLACES[island.model].pos[0]), z: up(gate.z - PLACES[island.model].pos[2]), y: up(gate.local[1]) },
    boundary: () => nav.boundary(),
    containsLand(x, z) { return Number.isFinite(nav.top(...toLocal(x, z))); },
    /** Highest floor under a visitor's feet that is not above `ceiling`. */
    floorHeight(x, z, ceiling = Infinity) { return up(nav.top(...toLocal(x, z), down(ceiling), .115)); },
    /** Is this floor part of the ground one can walk to and return from? */
    reachable(x, z, height) { return nav.reachable(...toLocal(x, z), down(height)); },
    blocksMovement(x, z, nextX, nextZ, feet, radius, height, skin = .05) {
      const from = x === nextX && z === nextZ ? undefined : toLocal(x, z);
      return nav.hits(...toLocal(nextX, nextZ), down(feet), { r: down(radius), height: down(height), skin: down(skin), from });
    },
    /** What a visitor or a seed meets when it comes down at a point. */
    queryIsland(x, z, radius = .13) {
      const [lx, lz] = toLocal(x, z);
      const ground = nav.ground(lx, lz, radius < .01 ? .02 : .115), top = nav.top(lx, lz);
      const walkable = Number.isFinite(ground) && (radius < .01 || !nav.hits(lx, lz, ground, { r: down(radius) * .5 }));
      const height = Number.isFinite(ground) ? ground : Number.isFinite(top) ? top : nav.sea;
      return { x, z, height: up(height), walkable, blockedBy: walkable ? null : Number.isFinite(top) ? 'stone' : 'island_boundary',
        surfaceType: nav.plantable(lx, lz) ? 'terrain' : 'stone', slopeDegrees: 0, normal: [0, 1, 0],
        waterBelow: !Number.isFinite(top), waterSurfaceY: null, waterDepth: 0 };
    },
    canPlant(x, z) { return nav.plantable(...toLocal(x, z)); },
    /** Distance to the first stone along a ray, both in the game's units and relative to the island's centre. */
    rayDistance([x, y, z], [dx, dy, dz], far) {
      const [lx, lz] = toLocal(x, z);
      return up(nav.ray([lx, down(y), lz], [dx * cos - dz * sin, dy, dx * sin + dz * cos], down(far)));
    },
    /** Every open planting spot, in the game's units: [x, z, height]. */
    openGround() { return openGround ??= nav.openPoints().map(([x, z, y]) => [...localToIsland(x, z), up(y)]); },
    /** Open planting spots, spread out, in a fixed order. */
    openSpots(spacing = 2) {
      const spots = [];
      for (const { x, z } of nav.survey().nodes) {
        if (!nav.plantable(x, z) || spots.some(([a, b]) => Math.hypot(a - x, b - z) < spacing)) continue;
        spots.push([x, z]);
      }
      return spots.map(([x, z]) => localToIsland(x, z));
    },
    spawn() {
      const view = homeViews[island.model];
      let best = null;
      for (const node of nav.survey().nodes) {
        const distance = Math.hypot(node.x - view.from[0], node.z - view.from[1]) + Math.abs(node.y) * 3;
        if (!best || distance < best.distance) best = { distance, node };
      }
      const [x, z] = localToIsland(best.node.x, best.node.z);
      const [targetX, targetZ] = localToIsland(...view.target);
      return { x, z, yaw: Math.atan2(targetX - x, z - targetZ), pitch: view.pitch };
    },
    update(elapsed) { land.update(elapsed); },
  };
  models.set(id, model);
  return model;
}

export function canPlantOnIsland(id, x, z) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  return Boolean(islandModel(id)?.canPlant(x, z));
}

/* Ideas planted before the islands were rebuilt may stand where there is now water or a wall.
   They keep their recorded place in the garden's data and are shown at the nearest open ground instead. */
const settled = new Map();
export function settlePlants(id, plants) {
  const model = islandModel(id);
  const taken = plants.filter(plant => canPlantOnIsland(id, plant.x, plant.z)).map(plant => [plant.x, plant.z]);
  let spots;
  return plants.map(plant => {
    let { x, z } = plant;
    if (!canPlantOnIsland(id, x, z)) {
      const key = id + ':' + plant.id + ':' + x + ':' + z;
      if (!settled.has(key)) {
        spots ??= model.openSpots(1.1);
        const free = spots.filter(([a, b]) => !taken.some(([p, q]) => Math.hypot(a - p, b - q) < .9));
        const near = (free.length ? free : spots).reduce((best, spot) =>
          Math.hypot(spot[0] - x, spot[1] - z) < Math.hypot(best[0] - x, best[1] - z) ? spot : best);
        settled.set(key, near);
      }
      [x, z] = settled.get(key);
      taken.push([x, z]);
    }
    return { ...plant, x, z, y: model.queryIsland(x, z, 0).height };
  });
}
