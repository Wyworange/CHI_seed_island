import assert from 'node:assert/strict';
import test from 'node:test';
import { islands } from '../public/islands.mjs';
import { canPlantOnIsland, islandModel, settlePlants } from '../public/island-kit/navigation.mjs';
import { specimenPoint, sceneryPlantPoints } from '../public/island-kit/specimen-points.mjs';
import { islandScale } from '../public/islands.mjs';

const body = 1.12;

test('Every island can be walked from its first step to its portal, with room to stand', () => {
  for (const { id, name } of islands) {
    const model = islandModel(id), nav = model.land && model, spawn = model.spawn();
    const start = model.queryIsland(spawn.x, spawn.z);
    assert.ok(start.walkable, name + ' spawn');
    assert.ok(!model.blocksMovement(spawn.x, spawn.z, spawn.x, spawn.z, start.height, .117, body), name + ' headroom');
    assert.ok(nav.reachable(spawn.x, spawn.z, start.height), name + ' spawn and portal are connected');
    assert.ok(model.queryIsland(model.gate.x, model.gate.z).walkable, name + ' portal stage');
    assert.ok(model.openSpots(1).length >= 40, name + ' has room for ideas');
    assert.equal(model.floorHeight(40, 40, 5), -Infinity);
    assert.ok(!model.queryIsland(40, 40).walkable);
  }
});

test('The floor under a terrace is found below it, not on its roof', () => {
  const model = islandModel(1);
  let covered = 0;
  for (let x = -8; x <= 8; x += .5) for (let z = -8; z <= 8; z += .5) {
    const roof = model.queryIsland(x, z, 0);
    const below = model.floorHeight(x, z, roof.height - body);
    if (!roof.walkable || !Number.isFinite(below) || !model.reachable(x, z, below)) continue;
    covered++;
    assert.ok(below <= roof.height - body);
    assert.ok(Math.abs(model.floorHeight(x, z, below + .001) - below) < .001);
  }
  assert.ok(covered > 5, 'Sustainability is open underneath');
});

test('Ideas grow only on open ground, and older ones move to the nearest of it', () => {
  for (const { id } of islands) {
    for (const [x, z] of islandModel(id).openSpots(2)) assert.ok(canPlantOnIsland(id, x, z));
    const old = [{ id: 'a', x: 30, z: 0 }, { id: 'b', x: 30, z: 0 }, { id: 'c', x: -30, z: 4 }];
    const now = settlePlants(id, old);
    for (const plant of now) assert.ok(canPlantOnIsland(id, plant.x, plant.z));
    assert.ok(Math.hypot(now[0].x - now[1].x, now[0].z - now[1].z) > .5, 'two old ideas do not share one spot');
    assert.deepEqual(settlePlants(id, old).map(({ x, z }) => [x, z]), now.map(({ x, z }) => [x, z]));
    assert.ok(specimenPoint(id)?.view);
    for (const { x, z } of sceneryPlantPoints(id)) assert.ok(canPlantOnIsland(id, x * islandScale, z * islandScale));
  }
});
