import assert from 'node:assert/strict';
import test from 'node:test';
import { createFlight } from '../flight.js';

function newFlight(seed = 42) {
  return createFlight(() => (seed = seed * 48271 % 2147483647) / 2147483647);
}

test('steering stays within the three lanes', () => {
  const game = newFlight();
  for (const direction of [-1, 1]) {
    for (let i = 0; i < 4; i++) game.steer(direction);
    assert.equal(game.target, direction);
    for (let i = 0; i < 20; i++) game.step(0.05);
    assert.ok(Math.abs(game.x - direction) < 0.05);
  }
});

test('an idle flight gets the first star, loses one heart per tower and stops', () => {
  const game = newFlight();
  const hits = new Set();
  const events = [];
  for (let i = 0; i < 3600 && game.lives > 0; i++) {
    const next = game.rows.find(row => row.z > 0);
    const frame = game.step(1 / 60);
    events.push(...frame);
    if (frame.includes('bump')) {
      assert.ok(next.blocked.includes(0) && !hits.has(next));
      hits.add(next);
    }
    assert.equal(game.lives, 3 - hits.size);
  }
  assert.equal(events[0], 'star');
  assert.equal(hits.size, 3);
  assert.equal(events.filter(e => e === 'bump').length, 3);
  assert.equal(events.filter(e => e === 'end').length, 1);
  assert.equal(game.stars, events.filter(e => e === 'star').length);
  const distance = game.distance;
  assert.deepEqual(game.step(0.05), []);
  assert.equal(game.distance, distance);

  const fresh = newFlight();
  assert.deepEqual([fresh.distance, fresh.stars, fresh.lives, fresh.x, fresh.target], [0, 0, 3, 0, 0]);
});

test('a clear route remains reachable through successive rows at speed', () => {
  for (const seed of [1, 42, 321]) {
    const game = newFlight(seed);
    let pickups = 0, milestones = 0;
    for (let i = 0; i < 3600; i++) {
      const next = game.rows.find(row => row.z > 0);
      const star = next.star;
      const goal = star ?? game.target;
      assert.ok(!next.blocked.includes(goal));
      if (goal !== game.target) game.steer(Math.sign(goal - game.target));
      const frame = game.step(0.05);
      if (star !== null && next.z <= 0) pickups++;
      if (frame.includes('milestone')) milestones++;
      assert.equal(game.lives, 3);
      assert.equal(game.stars, pickups);
    }
    assert.ok(game.distance > 1000);
    assert.equal(milestones, Math.floor(game.distance / 100));
    assert.ok(pickups > 100);
  }
});
