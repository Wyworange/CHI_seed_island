import assert from 'node:assert/strict';
import test from 'node:test';
import { growthStage } from '../garden.mjs';

test('An idea matures only when people from at least two fields have cared for it', () => {
  const cared = { likes: 9, commentCount: 12, participantCount: 6, replyParticipantCount: 4, otherParticipated: true };
  assert.equal(growthStage({ ...cared, fieldCount: 1 }), 2);
  assert.equal(growthStage({ ...cared, fieldCount: 2 }), 4);
  assert.equal(growthStage({ ...cared, participantCount: 3, fieldCount: 3 }), 2);
});
