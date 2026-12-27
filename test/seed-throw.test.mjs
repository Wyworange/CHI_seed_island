import assert from 'node:assert/strict';
import test from 'node:test';
import { canPlantOnIsland, islandModel } from '../public/island-kit/navigation.mjs';
import { islandScale } from '../public/islands.mjs';
import { createScene } from '../public/scene.mjs';

/* Throwing a seed used to depend on one fixed point ahead of the visitor, which was usually a seam, a wall or the sea.
   Now it goes where the visitor taps and settles on the nearest open ground. */
test('A tap plants a seed from anywhere, looking anywhere, close to where it was aimed', () => {
  const listeners = new Map(), frames = [];
  const canvas = {
    addEventListener(type, listener) { listeners.set(type, listener); },
    focus() {}, setPointerCapture() {},
    getContext() { return { setTransform() {}, clearRect() {} }; },
    getBoundingClientRect() { return { left: 0, top: 0, width: 960, height: 540 }; },
  };
  const button = { ...canvas, addEventListener(type, listener) { button[type] = listener; }, setAttribute() {}, dataset: {} };
  const tip = { hidden: true };
  const saved = Object.fromEntries(['document', 'window', 'requestAnimationFrame', 'devicePixelRatio']
    .map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  globalThis.document = { activeElement: canvas, querySelector: () => null,
    getElementById: id => id === 'seed-mode' ? button : id === 'planting-tip' ? tip : null };
  globalThis.window = { addEventListener() {} };
  globalThis.requestAnimationFrame = callback => frames.push(callback);
  globalThis.devicePixelRatio = 1;
  let seed = 7;
  const random = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296;
  try {
    for (const island of [0, 1, 2]) {
      frames.length = 0;
      const landings = [], model = islandModel(island);
      const scene = createScene(canvas, { islandRenderer: { player() {} }, isVisible: () => false, onThrowRequest: () => true,
        onLanding: (result, point) => landings.push({ result, point }) });
      scene.update([], island, []);
      frames.shift()(0);
      const places = model.openGround();
      let far = 0, slowest = 0;
      for (let i = 0; i < 150; i++) {
        const [x, z] = places[Math.floor(random() * places.length)];
        scene.arrive({ x, z, yaw: random() * 6.28, pitch: random() * 1.1 - .75 });
        button.click();
        const event = { pointerId: 1, button: 0, pointerType: 'mouse', clientX: random() * 960, clientY: random() * 540, preventDefault() {} };
        listeners.get('pointerdown')(event);
        const start = performance.now();
        listeners.get('pointerup')(event);
        slowest = Math.max(slowest, performance.now() - start);
        frames.shift()(performance.now() + 4000);
        assert.equal(landings.length, i + 1, 'the seed lands');
        const { result, point } = landings.at(-1);
        assert.equal(result, 'planted', `island ${island}, throw ${i}`);
        assert.ok(canPlantOnIsland(island, point.x * islandScale, point.z * islandScale), 'the server accepts the spot');
        if (Math.hypot(point.x * islandScale - x, point.z * islandScale - z) > 9.4) far++;
      }
      assert.equal(far, 0);
      assert.ok(slowest < 60, 'a throw answers at once: ' + slowest.toFixed(0) + ' ms');
    }
  } finally {
    for (const [key, value] of Object.entries(saved)) value ? Object.defineProperty(globalThis, key, value) : delete globalThis[key];
  }
});
