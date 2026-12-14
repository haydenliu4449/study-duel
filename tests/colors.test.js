import assert from 'node:assert/strict';
import test from 'node:test';
import { playerColor, DEFAULT_COLORS } from '../src/colors.js';

test('defaults skip colors someone picked, and never repeat', () => {
  const P = [{ id: 'a', color: '#ff6b4a' }, { id: 'b' }, { id: 'c', color: '#b98cff' }, { id: 'd' }, { id: 'e' }];
  const cs = P.map((p) => playerColor(P, p.id));
  assert.equal(new Set(cs).size, 5);
  assert.equal(cs[1], DEFAULT_COLORS[2], 'orange and purple are taken');
  assert.equal(playerColor(P, 'a'), '#ff6b4a');
});

test('two people with no choices keep the old defaults', () => {
  const P = [{ id: 'a' }, { id: 'b' }];
  assert.equal(playerColor(P, 'a'), '#ff6b4a');
  assert.equal(playerColor(P, 'b'), '#b98cff');
});
