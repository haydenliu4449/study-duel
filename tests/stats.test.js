import assert from 'node:assert/strict';
import test from 'node:test';
import { standings } from '../src/stats.js';

const P = [{ id: 'a' }, { id: 'b' }];
const days = ['2026-12-05', '2026-12-06', '2026-12-07', '2026-12-08'];
const S = (user_id, day, minutes, blocks = 1) => ({ user_id, day, minutes, blocks });

test('daily winners only for finished days; ties and empty days have no winner', () => {
  const scores = [S('a', '2026-12-05', 100), S('b', '2026-12-05', 90),
    S('a', '2026-12-06', 50), S('b', '2026-12-06', 50),
    S('b', '2026-12-07', 30), S('a', '2026-12-07', 200)];
  const r = standings(P, scores, days, '2026-12-07');
  assert.equal(r.dayResults[0].winner, 'a');
  assert.equal(r.dayResults[1].winner, null);
  assert.equal(r.dayResults[1].tie, true);
  assert.equal(r.dayResults[2].complete, false);
  assert.equal(r.dayResults[2].winner, null, 'today is still in play');
  assert.equal(r.players.a.daysWon, 1);
  assert.equal(r.players.b.daysWon, 0);
  assert.equal(r.dayResults.length, 3, 'future days excluded');
  assert.equal(r.over, false);
});

test('totals, leader, margin, best day, streaks', () => {
  const scores = [S('a', '2026-12-05', 60), S('a', '2026-12-06', 120), S('a', '2026-12-08', 30),
    S('b', '2026-12-05', 300, 12)];
  const r = standings(P, scores, days, '2026-12-09');
  assert.equal(r.over, true);
  assert.equal(r.players.a.total, 210);
  assert.equal(r.players.b.total, 300);
  assert.equal(r.leader, 'b');
  assert.equal(r.margin, 90);
  assert.equal(r.players.a.bestDay, '2026-12-06');
  assert.equal(r.players.a.longestStreak, 2);
  assert.equal(r.players.b.blocks, 12);
  assert.equal(r.dayResults.at(-1).winner, 'a', 'last day decided once the competition is over');
  assert.equal(r.players.a.daysWon, 2); // b took the 5th (300 vs 60)
});

test('today with no study yet does not break the current streak', () => {
  const r = standings(P, [S('a', '2026-12-05', 60), S('a', '2026-12-06', 60)], days, '2026-12-07');
  assert.equal(r.players.a.streak, 2);
});

test('exact tie overall', () => {
  const r = standings(P, [S('a', '2026-12-05', 60), S('b', '2026-12-05', 60)], days, '2026-12-09');
  assert.equal(r.tie, true);
  assert.equal(r.leader, null);
});

test('one player only: no winners, no crash', () => {
  const r = standings([{ id: 'a' }], [S('a', '2026-12-05', 60)], days, '2026-12-06');
  assert.equal(r.dayResults[0].winner, null);
  assert.equal(r.leader, null);
});
