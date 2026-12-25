import assert from 'node:assert/strict';
import test from 'node:test';
import { Group } from '../public/island-kit/three.module.min.js';
import { createPlantedTrees, plantTop } from '../public/island-kit/planted-trees.mjs';

test('idea plants follow earned stages, shrink in dormancy, and revive', () => {
  const scene = new Group();
  const trees = createPlantedTrees(scene);
  for (const island of [0, 1, 2]) {
    const plant = { id: 'idea', x: 0, y: 0, z: 0, originalIsland: (island + 1) % 3 };
    const draw = (growth, now, extra) => trees.drawPlanted(island, [{ ...plant, growth, ...extra }], [0, 0, 0], now);
    assert.equal(draw(0, 0).size, 1);
    assert.equal(trees.stage(island, plant.id), 'seed');
    draw(1, 5000);
    assert.equal(trees.stage(island, plant.id), 'sprout');
    assert.ok(trees.blocksPlanted(island, { ...plant, growth: 1 }, 1, 0, .05, 0, 0, .13, .8));
    assert.ok(!trees.blocksPlanted(island, { ...plant, growth: 1 }, .05, 0, 1, 0, 0, .13, .8), 'walking away is free');
    assert.ok(trees.takeChanged());
    draw(2, 10000);
    assert.equal(trees.stage(island, plant.id), 'young');
    draw(4, 15000);
    draw(4, 20000);
    assert.equal(trees.stage(island, plant.id), 'mature');
    trees.takeChanged();
    draw(4, 20100);
    assert.equal(trees.takeChanged(), false, 'a settled plant leaves the shadows alone');
    const root = scene.children.at(-1), full = root.scale.x;
    draw(4, 21000, { dormant: true, displayScale: .28 });
    draw(4, 24000, { dormant: true, displayScale: .28 });
    assert.equal(trees.stage(island, plant.id), 'mature', 'dormancy keeps the earned stage');
    assert.ok(root.scale.x < full * .5);
    draw(4, 25000);
    draw(4, 28000);
    assert.equal(root.scale.x, full);
    trees.drawPlanted(island, [], [0, 0, 0], 29000);
    assert.equal(trees.stage(island, plant.id), undefined);
    assert.equal(scene.children.length, 0);
  }
});

test('a mature plant stands about three visitors tall', () => {
  const height = plantTop({ growth: 4 });
  assert.ok(height > 2.4 * 1.12 && height < 3.4 * 1.12, String(height));
});
