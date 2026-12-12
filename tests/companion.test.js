import assert from 'node:assert/strict';
import test from 'node:test';
import { growth, companionOf, THRESHOLD_HOURS } from '../src/companion.js';

test('stages follow the hour thresholds', () => {
  assert.equal(growth('tree', 0).stage, 0);
  assert.equal(growth('tree', 59).stage, 0);
  assert.equal(growth('tree', 60).stage, 1);
  assert.equal(growth('dog', 3 * 60).name, 'Playful puppy');
  assert.equal(growth('tree', 39 * 60 + 59).stage, 6);
  assert.equal(growth('tree', 40 * 60).stage, 7);
  assert.equal(growth('tree', 500 * 60).stage, THRESHOLD_HOURS.length - 1);
});

test('minutes to next stage and progress', () => {
  const g = growth('tree', 90); // 1.5 h: between 1 h and 3 h
  assert.equal(g.minutesToNext, 90);
  assert.equal(g.progress, 0.25);
  const top = growth('dog', 41 * 60);
  assert.equal(top.minutesToNext, null);
  assert.equal(top.progress, 1);
});

test('defaults: tree, and bad input is safe', () => {
  assert.equal(companionOf({}), 'tree');
  assert.equal(companionOf({ companion: 'dog' }), 'dog');
  assert.equal(companionOf({ companion: 'cat' }), 'tree');
  assert.equal(growth('tree', undefined).stage, 0);
  assert.equal(growth('tree', -5).stage, 0);
});
