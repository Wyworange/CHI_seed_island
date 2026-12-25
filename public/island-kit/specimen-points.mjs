import { islands, islandScale } from '../islands.mjs';
import { islandModel } from './navigation.mjs';

export const examplePlantId = island => 'dec0de00-0000-4000-8000-00000000000' + island;
export const sceneryPlantId = (island, index) =>
  'dec0de01-0000-4000-8000-' + String(island * 1000 + index).padStart(12, '0');
export const supplementalPlantId = (island, index) =>
  'dec0de02-0000-4000-8000-' + String(island * 1000 + index).padStart(12, '0');

export const isExamplePlant = id => /^dec0de0[012]-0000-4000-8000-\d{12}$/.test(id);

const eyeHeight = 1.05, spacing = 2.4;
const samples = [7, 5, 3]; // example ideas already growing on each island

/* A place to stand and see a plant whole, about three steps back. */
function viewOf(model, x, z) {
  const ground = model.queryIsland(x, z, 0).height;
  for (const distance of [3.4, 2.9, 2.4]) {
    for (let step = 0; step < 16; step++) {
      const angle = Math.ceil(step / 2) * (step % 2 ? 1 : -1) * Math.PI / 8;
      const viewX = x + Math.sin(angle) * distance, viewZ = z + Math.cos(angle) * distance;
      const view = model.queryIsland(viewX, viewZ);
      if (!view.walkable || Math.abs(view.height - ground) > .9) continue;
      const eye = view.height + eyeHeight, dx = x - viewX, dy = ground + .5 - eye, dz = z - viewZ;
      const length = Math.hypot(dx, dy, dz);
      if (model.rayDistance([viewX, eye, viewZ], [dx / length, dy / length, dz / length], length) < length - .3) continue;
      return { x: viewX, z: viewZ, feet: view.height, yaw: Math.atan2(dx, -dz), pitch: Math.atan2(ground + 1.18 - eye, distance) };
    }
  }
  return null;
}

const point = (x, z, view) => ({ x: x / islandScale, z: z / islandScale, ...(view && { view }) });

export function sceneryPlantPoints(island) {
  const spots = islandModel(island).openSpots(spacing), count = samples[island];
  // Spread them over the whole island instead of taking the first few.
  return Array.from({ length: count }, (_, index) => point(...spots[Math.floor((index + .5) * spots.length / count)]));
}

export function specimenPoint(id, occupied = []) {
  if (!islands.some(island => island.id === id)) return null;
  const model = islandModel(id), spawn = model.spawn();
  const near = ([x, z]) => Math.abs(Math.hypot(x - spawn.x, z - spawn.z) - 3.6) + Math.abs(model.queryIsland(x, z, 0).height) * .8;
  const spots = model.openSpots(1).toSorted((a, b) => near(a) - near(b));
  for (const [x, z] of spots) {
    if (occupied.some(plant => Math.hypot(x - plant.x * islandScale, z - plant.z * islandScale) < 1.9)) continue;
    const view = viewOf(model, x, z);
    if (view) return point(x, z, view);
  }
  return null;
}
