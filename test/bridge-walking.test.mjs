import assert from 'node:assert/strict';
import test from 'node:test';
import { islandModel } from '../public/island-kit/navigation.mjs';
import { bridgeAirSpan, bridgePath, bridgeSpeedFactor, bridgeSurfaceHeight, stageRadius } from '../public/plots.mjs';
import { createScene } from '../public/scene.mjs';

function stage() {
  const listeners = new Map(), keyEvents = new Map(), frames = [];
  const canvas = {
    addEventListener(type, listener) { listeners.set(type, listener); },
    focus() {}, setPointerCapture() {},
    getContext() { return { setTransform() {}, clearRect() {} }; },
    getBoundingClientRect() { return { left: 0, top: 0, width: 640, height: 360 }; },
  };
  const saved = Object.fromEntries(['document', 'window', 'requestAnimationFrame', 'devicePixelRatio']
    .map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  globalThis.document = { activeElement: canvas, getElementById: id => id === 'seed-mode' ? canvas : null, querySelector: () => null };
  globalThis.window = { addEventListener: (type, listener) => keyEvents.set(type, listener) };
  globalThis.requestAnimationFrame = callback => frames.push(callback);
  globalThis.devicePixelRatio = 1;
  let clock = 0;
  const tick = (count = 1) => { for (let i = 0; i < count; i++) frames.shift()(clock += 1000 / 60); };
  return {
    canvas, tick, clear() { frames.length = 0; },
    key(code, count) { keyEvents.get('keydown')({ code, preventDefault() {} }); tick(count); keyEvents.get('keyup')({ code }); },
    restore() { for (const [key, value] of Object.entries(saved)) value ? Object.defineProperty(globalThis, key, value) : delete globalThis[key]; },
  };
}

test('A portal opens only for a visitor with access, and the bridge exists only for someone who walked through it', () => {
  const game = stage();
  try {
    for (const [first, last] of [[0, 1], [0, 2], [1, 2]]) {
      for (const [from, to] of [[first, last], [last, first]]) {
        const route = `${from} → ${to}`;
        const link = canCross => island => [{ permanent: true, open: true, canCross, ends: [{ island: first }, { island: last }],
          destination: island === first ? last : first }];
        const path = bridgePath(link(true)(from)[0], from), forward = from === first ? 1 : -1;
        const along = d => forward === 1 ? d : path.length - d; // distance from the near gate
        const air = bridgeAirSpan(path, from, true);
        assert.equal(bridgeSpeedFactor(air.start, air), 1);
        const [a, , b] = path.point(along(0)), [c, , d] = path.point(along(1));
        const yaw = Math.atan2(c - a, b - d);
        game.clear();
        let view, crossings = 0;
        const denied = [], sampled = new Error('sampled');
        let sampling = false;
        const camera = () => { sampling = true; try { game.tick(); } catch (error) { if (error !== sampled) throw error; } sampling = false; return view; };
        const scene = createScene(game.canvas, {
          islandRenderer: { player(canvas, state) { view = state; throw sampled; } },
          isVisible: () => sampling,
          onBridgeLocked: island => denied.push(island),
          onCross(island) { crossings++; assert.equal(island, to); scene.update([], to, link(true)(to), { carryPose: true }); },
        });
        const near = () => { const { x, z } = camera(); const q = path.locate(x, z).distance; return forward === 1 ? q : path.length - q; };
        const [px, , pz] = path.point(along(-1.6));

        scene.update([], from, link(false)(from));
        scene.arrive({ x: px, z: pz, yaw });
        game.key('KeyW', 90);
        assert.ok(near() < 0, route + ' stays shut without access');
        assert.deepEqual(denied.slice(0, 1), [to]);
        assert.equal(view.portal.opening, 0, route + ' the portal does not react');
        assert.equal(view.portal.touch, null);

        scene.update([], from, link(true)(from));
        scene.arrive({ x: px, z: pz, yaw });
        game.key('KeyW', 45);
        assert.ok(near() < 0);
        assert.ok(view.portal.touch, route + ' walking into it touches it');
        assert.equal(view.portal.walker, null, 'no bridge yet');
        game.tick(110);
        assert.equal(camera().portal.opening, 1);
        game.key('KeyW', 70);
        assert.ok(near() > 0, route + ' passes once open');
        assert.equal(view.portal.walker.to, to);
        game.key('KeyW', 1500);
        assert.equal(crossings, 1, route + ' crosses once');
        const home = scene.pose();
        assert.ok(home, route + ' ends on solid ground');
        const model = islandModel(to), { gate } = model;
        assert.ok(Math.hypot(home.x - gate.x, home.z - gate.z) < 8 && model.queryIsland(home.x, home.z).walkable);

        // Beside the frame there is only the edge of the stage: no stones without the portal.
        scene.update([], from, link(true)(from));
        const side = stageRadius * .8;
        const [sx, , sz] = path.point(along(.2), side);
        if (islandModel(from).queryIsland(sx, sz).walkable) {
          scene.arrive({ x: sx, z: sz, yaw });
          game.key('KeyW', 120);
          assert.ok(near() < stageRadius + .4, route + ' no bridge around the portal');
        }
        assert.ok(Math.abs(bridgeSurfaceHeight(path, along(stageRadius), 0) - path.endpoints[forward === 1 ? 0 : 1].y) < .3);

        // A saved position below the ground recovers.
        const spawn = islandModel(from).spawn();
        scene.arrive({ ...spawn, feet: -5 });
        game.tick(3);
        assert.ok(scene.pose(), route + ' recovers');
      }
    }
  } finally { game.restore(); }
});
