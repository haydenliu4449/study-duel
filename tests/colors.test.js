import assert from 'node:assert/strict';
import test from 'node:test';
import { playerColor, DEFAULT_COLORS } from '../src/colors.js';

test('defaults skip colors someone picked, and never repeat', () => {
  const P = [{ id: 'a', color: '#ff6b4a' }, { id: 'b' }, { id: 'c', color: '#b98cff' }, { id: 'd' }, { id: 'e' }];
  const cs = P.map((p) => playerColor(P, p.id));
  assert.equal(new Set(cs).size, 5);
  assert.equal(cs[1], DEFAULT_COLORS[2], 'its own default (purple) is taken by c, so the next free one');
  assert.equal(playerColor(P, 'a'), '#ff6b4a');
});

test('two people with no choices keep the old defaults', () => {
  const P = [{ id: 'a' }, { id: 'b' }];
  assert.equal(playerColor(P, 'a'), '#ff6b4a');
  assert.equal(playerColor(P, 'b'), '#b98cff');
});

test('second person keeps purple when the first picked a custom color', () => {
  const P = [{ id: 'a', color: '#4ac0ff' }, { id: 'b' }, { id: 'c' }, { id: 'd' }];
  assert.equal(playerColor(P, 'b'), '#b98cff');
  assert.equal(playerColor(P, 'c'), DEFAULT_COLORS[2]);
  assert.notEqual(playerColor(P, 'd'), '#4ac0ff', 'skips the color a picked');
});
