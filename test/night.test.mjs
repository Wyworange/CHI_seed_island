import assert from 'node:assert/strict';
import test from 'node:test';
import { nightAt, nightNow } from '../public/island-kit/world/night.js';

test('Night follows the clock and can be held for a picture', () => {
  assert.equal(nightAt(12), 0);
  assert.equal(nightAt(7), 0);
  assert.equal(nightAt(23), 1);
  assert.equal(nightAt(2), 1);
  assert.ok(nightAt(18.25) > .4 && nightAt(18.25) < .6);
  assert.equal(nightNow(new Date(2026, 11, 26, 12), '?sky=night'), 1);
  assert.equal(nightNow(new Date(2026, 11, 26, 23), '?sky=day'), 0);
});
