/* The idea plants in the garden. Their stage and rest come from the garden's own rules (context.md);
   their colour and outline come from the island the idea was born on. */
import { islands, islandScale } from '../islands.mjs';
import { displayOriginIsland } from './island-icons.mjs';
import { glowTexture, paint } from './world/paint.js';
import { CROWN, ideaPlant, treeHue, treeLight } from './world/energy.js';
import { DoubleSide } from './three.module.min.js';

const growthForms = ['seed', 'sprout', 'young', 'young', 'mature'];
// The workbench can ask for a stage by name.
const namedForms = { seed: 'seed', sprout: 'sprout', sapling: 'young', young: 'young', mature: 'mature',
  dormant: 'mature', withered: 'mature', revived: 'mature' };
const reviveTime = 900;

export const plantStageName = plant => namedForms[plant.previewStage] ?? growthForms[plant.growth] ?? 'seed';

/** How far a dormant plant has shrunk: 0 awake, 1 back to seedling size. */
export function restAmount(plant) {
  if (!plant.dormant) return 0;
  const scale = plant.displayScale ?? 1;
  return plant.previewStage && scale >= 1 ? 1 : Math.min(1, Math.max(.12, (1 - scale) / .72));
}

/** Height of a plant above its ground, in the game's units. */
export function plantTop(plant) {
  return CROWN[plantStageName(plant)][1] * islandScale * (1 - .58 * restAmount(plant));
}

function variantOf(id) {
  let sum = 0;
  for (const letter of String(id)) sum = (sum * 31 + letter.charCodeAt(0)) >>> 0;
  return sum % 3;
}

export function createPlantedTrees(root) {
  const planted = new Map();
  let activeIsland = null, changed = false;

  function entryFor(island, plant) {
    const key = island + ':' + plant.id;
    const originIsland = displayOriginIsland(plant) ?? plant.originalIsland ?? island;
    let entry = planted.get(key);
    if (entry && entry.originIsland !== originIsland) {
      entry.plant.dispose();
      planted.delete(key);
      entry = null;
    }
    if (!entry) {
      const model = islands[originIsland]?.model ?? islands[island].model;
      const ground = islands[island].model;
      entry = { island, originIsland, id: plant.id, rest: restAmount(plant), restFrom: 0, restSince: -1e9,
        plant: ideaPlant({ origin: model, variant: variantOf(plant.id), glow: glowTexture(),
          skin: uniforms => paint(ground, { flat: true, side: DoubleSide, idea: uniforms }) }) };
      root.add(entry.plant.root);
      planted.set(key, entry);
      changed = true;
    }
    return entry;
  }

  return {
    /** garden positions are relative to `origin`, in the game's units. */
    drawPlanted(island, garden, origin, now, pixels = 800) {
      activeIsland = island;
      const native = new Set(), current = new Set();
      for (const plant of garden) {
        const placed = plant.island ?? island;
        const entry = entryFor(placed, plant);
        const key = placed + ':' + plant.id;
        current.add(key);
        if (entry.plant.set(plantStageName(plant), now)) changed = true;
        const rest = restAmount(plant);
        if (rest !== entry.goal) {
          entry.restFrom = entry.goal === undefined ? rest : entry.rest;
          entry.restSince = now;
          entry.goal = rest;
          changed = true;
        }
        const k = Math.min(1, (now - entry.restSince) / reviveTime);
        entry.rest = entry.restFrom + (rest - entry.restFrom) * k * k * (3 - 2 * k);
        entry.plant.root.position.set((origin[0] + plant.x) / islandScale,
          (origin[1] + (plant.y ?? 0)) / islandScale + .015, (origin[2] + plant.z) / islandScale);
        if (entry.plant.update(now / 1000, now, entry.rest, pixels) || k < 1) changed = true;
        native.add(plant);
      }
      for (const [key, entry] of planted) {
        if (current.has(key)) continue;
        entry.plant.dispose();
        planted.delete(key);
        changed = true;
      }
      return native;
    },
    /** The few plants nearest to the camera cast coloured light on the stones around them. */
    lightFrom(x, z) {
      const list = [...planted.values()].filter(entry => entry.plant.light > .02)
        .map(entry => [Math.hypot(entry.plant.root.position.x - x, entry.plant.root.position.z - z), entry])
        .sort((a, b) => a[0] - b[0]);
      treeLight.forEach((light, index) => {
        const entry = list[index]?.[1];
        if (!entry) { light.set(0, -99, 0); return; }
        light.copy(entry.plant.root.position).y += .35 + .95 * entry.plant.light;
        treeHue[index].copy(entry.plant.hue).multiplyScalar(Math.min(1, entry.plant.light * 1.3));
      });
    },
    /** True once after anything changed that the shadows should follow. */
    takeChanged() { const was = changed; changed = false; return was; },
    stage(island, id) { return planted.get(island + ':' + id)?.plant.stage; },
    /** Simple upright volumes for picking and for hiding labels behind crowns, in world units. */
    volumes() {
      return [...planted.values()].filter(entry => entry.island === activeIsland).map(entry => {
        const [half, height] = CROWN[entry.plant.stage], size = 1 - .58 * entry.rest;
        const { x, y, z } = entry.plant.root.position;
        return { id: entry.id, x, y, z, r: half * size, h: height * size, crown: entry.plant.stage === 'mature' ? .45 : 0 };
      });
    },
    blocksPlanted(island, plant, x, z, nextX, nextZ, feet, radius, height) {
      const stage = plantStageName(plant), size = 1 - .58 * restAmount(plant);
      const trunk = CROWN[stage][2] * islandScale * size;
      if (!trunk) return false;
      const ground = plant.y ?? 0;
      if (feet >= ground + 1.6 * size || feet + height <= ground) return false;
      const before = Math.hypot(x - plant.x, z - plant.z), after = Math.hypot(nextX - plant.x, nextZ - plant.z);
      return after < radius + trunk && (after < before || (x === nextX && z === nextZ));
    },
  };
}
